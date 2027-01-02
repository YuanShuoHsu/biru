"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import { usePrepaidPurchaseFormSchema } from "./definitions";

import BottomBar from "@/components/BottomBar";
import BackButton from "@/components/BottomBar/BackButton";
import NextButton from "@/components/BottomBar/NextButton";
import CartLine from "@/components/CartLine";
import CartTotal from "@/components/CartTotal";
import ContactFields from "@/components/ContactFields";
import CustomizedAccordions from "@/components/CustomizedAccordions";
import FormBox from "@/components/FormBox";
import { StyledCardContent } from "@/components/FormCard";
import InvoiceFields from "@/components/InvoiceFields";
import OrderStepper from "@/components/OrderStepper";
import PrepaidPausedAlert from "@/components/PrepaidPausedAlert";
import PrepaidSetSpinner from "@/components/PrepaidSetSpinner";
import SubmissionBusyAlert from "@/components/SubmissionBusyAlert";

import { query } from "@/constants/query";

import { zodResolver } from "@hookform/resolvers/zod";

import { useBusyRetry } from "@/hooks/useBusyRetry";
import { useCheckMobileCarrier } from "@/hooks/useCheckMobileCarrier";
import { useConfirmCompanyInvoice } from "@/hooks/useConfirmCompanyInvoice";
import { useFocusFirstError } from "@/hooks/useFocusFirstError";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { usePrepaidSetLabel } from "@/hooks/usePrepaidSetLabel";
import { useRedemptionStoresLabel } from "@/hooks/useRedemptionStoresLabel";
import { useSession } from "@/hooks/useSession";

import { useRouter } from "@/i18n/navigation";

import {
  Card,
  Container,
  Divider,
  Link,
  List,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { CheckoutDefaults } from "@/types/checkoutDefaults";
import type { CheckoutEcpayDto, CheckoutEcpayResponse } from "@/types/ecpay";
import type { CreateOrderResponse } from "@/types/orders";
import type {
  CreatePrepaidPurchaseDto,
  PrepaidPlan,
} from "@/types/prepaidPlans";

import { isServerBusy } from "@/utils/busyRetry";
import {
  type CustomerInvoiceFormValues,
  getCustomerInvoiceDefaults,
  toOrderCustomer,
  toOrderInvoice,
} from "@/utils/customerInvoice";
import { ecpayLanguages, submitEcpayCheckout } from "@/utils/ecpay";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, sendRequest } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { localize } from "@/utils/locale";

const NOTICES = ["use", "escrow", "refund"] as const;

const StyledContainer = styled(Container)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
}));

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const BulletList = styled("ul")(({ theme }) => ({
  listStyle: "disc",
  margin: 0,
  paddingLeft: theme.spacing(2.5),
  ...theme.typography.body2,
  color: theme.vars.palette.text.secondary,

  "& li + li": {
    marginTop: theme.spacing(1),
  },
}));

interface PrepaidPurchaseProps {
  initialSetQuantity: number;
  lastInvoice: CheckoutDefaults["invoice"] | undefined;
  pausedUntil: string | null;
  plan: PrepaidPlan;
  sellerSlug: string;
}

const PrepaidPurchase = ({
  initialSetQuantity,
  lastInvoice,
  pausedUntil,
  plan,
  sellerSlug,
}: PrepaidPurchaseProps) => {
  const session = useSession();

  const [hasOrdered, setHasOrdered] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [setQuantity, setSetQuantity] = useState(initialSetQuantity);

  // https://developer.mozilla.org/en-US/docs/Web/API/Window/pageshow_event
  useEffect(() => {
    const handlePageShow = ({ persisted }: PageTransitionEvent) => {
      if (persisted) setIsRedirecting(false);
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const handleSetQuantityChange = (quantity: number) => {
    setSetQuantity(quantity);
    setIdempotencyKey(crypto.randomUUID());
  };

  const { busyDeadline, startBusyRetry } = useBusyRetry();

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const router = useRouter();

  const tOrder = useTranslations("order");
  const tPrepaid = useTranslations("prepaid");
  const tValidation = useTranslations("validation");

  const checkMobileCarrier = useCheckMobileCarrier(sellerSlug);

  const confirmCompanyInvoice = useConfirmCompanyInvoice();

  const prepaidPurchaseFormSchema = usePrepaidPurchaseFormSchema();

  const form = useForm<CustomerInvoiceFormValues>({
    defaultValues: getCustomerInvoiceDefaults(
      session?.user,
      locale,
      lastInvoice,
    ),
    resolver: zodResolver(prepaidPurchaseFormSchema),
    shouldFocusError: false,
  });
  const {
    control,
    formState: { isSubmitting },
    handleSubmit,
    setError,
    setValue,
  } = form;

  // https://nextjs.org/docs/app/guides/preserving-ui-state
  useLayoutEffect(() => {
    if (!hasOrdered) return;

    return () => {
      setHasOrdered(false);
      setIdempotencyKey(crypto.randomUUID());
      setIsRedirecting(false);
      setValue("invoice.carrierType", "");
      setValue("invoice.type", null);
    };
  }, [hasOrdered, setValue]);

  const fieldsRef = useRef<HTMLDivElement>(null);
  useFocusFirstError(control, fieldsRef);

  const [email, telephone] = useWatch({
    control,
    name: ["customer.email", "customer.telephone"],
  });

  const onSubmit = handleSubmit(async ({ customer, invoice }) => {
    if (!invoice.type) return;

    if (!(await checkMobileCarrier(invoice))) {
      setError("invoice.carrierNum", {
        message: tValidation("carrierNum.mobile.notFound"),
      });

      return;
    }

    if (!(await confirmCompanyInvoice(invoice))) return;

    const invoiceDto = toOrderInvoice(invoice, invoice.type);
    let completePath: string | null = null;

    const retry = startBusyRetry();

    try {
      const order = await retry((signal) =>
        sendRequest<CreateOrderResponse, CreatePrepaidPurchaseDto>({
          headers: { "Idempotency-Key": idempotencyKey },
          signal,
        })(`/api/prepaid-plans/${plan.id}/orders`, {
          arg: {
            customer: toOrderCustomer(customer),
            invoice: invoiceDto,
            giftQuantity: plan.giftQuantity,
            paidQuantity: plan.paidQuantity,
            setQuantity,
            unitPrice: plan.unitPrice,
          },
        }),
      );

      completePath = getHref("/prepaid/complete", {
        accessToken: order.accessToken,
        orderId: order.id,
        [query.seller]: sellerSlug,
      });

      setIsRedirecting(true);

      if (
        order.orderStatus !== "OrderPaymentDue" ||
        order.paymentIntegration === "embedded"
      ) {
        setHasOrdered(true);
        router.replace(
          order.orderStatus === "OrderPaymentDue"
            ? `${completePath}&pay=1`
            : completePath,
        );

        return;
      }

      submitEcpayCheckout(
        await retry(() =>
          sendRequest<CheckoutEcpayResponse, CheckoutEcpayDto>()("/api/ecpay", {
            arg: {
              accessToken: order.accessToken,
              Language: ecpayLanguages[locale],
              orderId: order.id,
              returnUrl: `${process.env.NEXT_PUBLIC_NEXT_URL}/${locale}${completePath}`,
              TradeDesc: tOrder("checkout.tradeDesc"),
            },
          }),
        ),
      );
    } catch (error) {
      enqueueSnackbar(
        !completePath && isServerBusy(error as FetchError)
          ? tOrder("checkout.busy.failed")
          : getErrorMessage(error),
        { variant: "error" },
      );

      const { info, status } = error as FetchError;

      if (completePath) {
        setHasOrdered(true);
        router.replace(completePath);
      } else if (info?.code === "planChanged") router.refresh();
      else if (status === 409) setIdempotencyKey(crypto.randomUUID());
    }
  });

  const {
    catalogItem,
    currency,
    giftQuantity,
    maxSetQuantity,
    name,
    paidQuantity,
    unitPrice,
  } = plan;
  const setPrice = Number(unitPrice) * paidQuantity;
  const amount = formatMoney(setPrice * setQuantity, currency);
  const setLabel = usePrepaidSetLabel({
    giftQuantity,
    paidQuantity,
    setQuantity,
  });
  const redemptionStoresLabel = useRedemptionStoresLabel();
  const isBusy = isSubmitting || isRedirecting;

  return (
    <StyledContainer disableGutters maxWidth="sm">
      <OrderStepper isPaymentDue prepaidPlanId={plan.id} />
      {pausedUntil && <PrepaidPausedAlert pausedUntil={pausedUntil} />}
      <FormProvider {...form}>
        <FormBox onSubmit={onSubmit}>
          <Card inert={isBusy} variant="outlined">
            <CustomizedAccordions
              defaultExpanded
              elevation={0}
              summary={<CartTotal amount={amount} />}
              variant="elevation"
            >
              <List disablePadding>
                <CartLine
                  amount={tPrepaid("plan.setPrice", {
                    amount: formatMoney(setPrice, currency),
                  })}
                  imageUrl={catalogItem.imageUrl}
                  name={localize(name, locale)}
                  secondary={[
                    tPrepaid("plan.redeems", {
                      name: localize(catalogItem.name, locale),
                    }),
                    setLabel,
                    redemptionStoresLabel(plan.redemptionStores),
                  ].join("\n")}
                >
                  <PrepaidSetSpinner
                    max={maxSetQuantity}
                    onChange={handleSetQuantityChange}
                    value={setQuantity}
                  />
                </CartLine>
              </List>
            </CustomizedAccordions>
            <Divider />
            <StyledCardContent>
              <StyledTypography color="textSecondary" variant="subtitle2">
                {tPrepaid("purchase.notice.title")}
              </StyledTypography>
              <BulletList>
                {NOTICES.map((notice) => (
                  <li key={notice}>
                    {tPrepaid(`purchase.notice.${notice}`, {
                      unitPrice: formatMoney(Number(unitPrice), currency),
                    })}
                  </li>
                ))}
                {paidQuantity > 1 && (
                  <li>
                    {tPrepaid("purchase.notice.refundExample", {
                      refund: formatMoney(
                        setPrice - Number(unitPrice),
                        currency,
                      ),
                      total: formatMoney(setPrice, currency),
                    })}
                  </li>
                )}
                <li>{tPrepaid("purchase.notice.refundLimit")}</li>
                <li>
                  {tPrepaid.rich("purchase.notice.terms", {
                    terms: (chunks) => (
                      <Link
                        href="/company/terms#prepaid-vouchers"
                        target="_blank"
                        underline="hover"
                      >
                        {chunks}
                      </Link>
                    ),
                  })}
                </li>
              </BulletList>
            </StyledCardContent>
          </Card>
          <Card inert={isBusy} ref={fieldsRef} variant="outlined">
            <StyledCardContent>
              <StyledTypography color="textSecondary" variant="subtitle2">
                {tOrder("checkout.title")}
              </StyledTypography>
              <ContactFields
                eitherContactAccepted
                emailRequired={!telephone}
                telephoneRequired={!email}
              />
              <Divider flexItem />
              <InvoiceFields lastInvoice={lastInvoice} />
              <Divider flexItem />
              <Typography color="textSecondary" variant="body2">
                {tPrepaid("purchase.credit")}
              </Typography>
            </StyledCardContent>
          </Card>
          {isSubmitting && busyDeadline && (
            <SubmissionBusyAlert deadline={busyDeadline} />
          )}
          <BottomBar>
            <BackButton
              disabled={isBusy}
              onClick={() => router.push("/prepaid")}
            >
              {tPrepaid("purchase.back")}
            </BackButton>
            <NextButton
              amount={amount}
              disabled={!!pausedUntil}
              loading={isBusy}
              type="submit"
            >
              {tPrepaid("purchase.submit")}
            </NextButton>
          </BottomBar>
        </FormBox>
      </FormProvider>
    </StyledContainer>
  );
};

export default PrepaidPurchase;
