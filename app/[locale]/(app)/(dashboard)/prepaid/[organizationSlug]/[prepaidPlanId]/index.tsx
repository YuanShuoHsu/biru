"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import { usePrepaidPurchaseFormSchema } from "./definitions";

import ContactFields from "@/components/ContactFields";
import FormBox from "@/components/FormBox";
import { StyledCardContent } from "@/components/FormCard";
import InvoiceFields from "@/components/InvoiceFields";
import PrepaidPlanSummary from "@/components/PrepaidPlanSummary";
import SubmissionBusyAlert from "@/components/SubmissionBusyAlert";

import { ORDER_MODE } from "@/constants/orderMode";

import { zodResolver } from "@hookform/resolvers/zod";

import { useBusyRetry } from "@/hooks/useBusyRetry";
import { useCheckMobileCarrier } from "@/hooks/useCheckMobileCarrier";
import { useSession } from "@/hooks/useSession";

import { useRouter } from "@/i18n/navigation";

import { CreditCard } from "@mui/icons-material";
import { Button, Card, Divider, Link, Typography } from "@mui/material";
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

const NOTICES = ["use", "refund", "escrow"] as const;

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
  lastInvoice: CheckoutDefaults["invoice"] | undefined;
  organizationSlug: string;
  plan: PrepaidPlan;
}

const PrepaidPurchase = ({
  lastInvoice,
  organizationSlug,
  plan,
}: PrepaidPurchaseProps) => {
  const session = useSession();

  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );
  const [isRedirecting, setIsRedirecting] = useState(false);

  // https://developer.mozilla.org/en-US/docs/Web/API/Window/pageshow_event
  useEffect(() => {
    const handlePageShow = ({ persisted }: PageTransitionEvent) => {
      if (persisted) setIsRedirecting(false);
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const { busyDeadline, startBusyRetry } = useBusyRetry();

  const locale = useLocale();

  const router = useRouter();

  const tOrder = useTranslations("order");
  const tPrepaid = useTranslations("prepaid");
  const tValidation = useTranslations("validation");

  const checkMobileCarrier = useCheckMobileCarrier(organizationSlug);

  const prepaidPurchaseFormSchema = usePrepaidPurchaseFormSchema();

  const form = useForm<CustomerInvoiceFormValues>({
    defaultValues: getCustomerInvoiceDefaults(
      session?.user,
      locale,
      lastInvoice,
    ),
    resolver: zodResolver(prepaidPurchaseFormSchema),
  });
  const {
    control,
    formState: { isSubmitting },
    handleSubmit,
    setError,
  } = form;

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

    const invoiceDto = toOrderInvoice(invoice, invoice.type);
    let completePath: string | null = null;

    const retry = startBusyRetry();

    try {
      const order = await retry((signal) =>
        sendRequest<CreateOrderResponse, CreatePrepaidPurchaseDto>({
          headers: { "Idempotency-Key": idempotencyKey },
          signal,
        })(
          `/api/organizations/${organizationSlug}/prepaid-plans/${plan.id}/orders`,
          {
            arg: {
              customer: toOrderCustomer(customer),
              invoice: invoiceDto,
              giftQuantity: plan.giftQuantity,
              paidQuantity: plan.paidQuantity,
              unitPrice: plan.unitPrice,
            },
          },
        ),
      );

      completePath = `/order/${ORDER_MODE.Pickup}/${organizationSlug}/complete?${new URLSearchParams(
        { accessToken: order.accessToken, orderId: order.id },
      )}`;

      setIsRedirecting(true);

      if (
        order.orderStatus !== "OrderPaymentDue" ||
        order.paymentIntegration === "embedded"
      ) {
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

      if (completePath) router.replace(completePath);
      else if (info?.code === "planChanged") router.refresh();
      else if (status === 409) setIdempotencyKey(crypto.randomUUID());
    }
  });

  return (
    <FormProvider {...form}>
      <FormBox onSubmit={onSubmit}>
        <Card variant="outlined">
          <StyledCardContent>
            <PrepaidPlanSummary plan={plan} />
            <Divider flexItem />
            <StyledTypography color="textSecondary" variant="subtitle2">
              {tPrepaid("purchase.notice.title")}
            </StyledTypography>
            <BulletList>
              {NOTICES.map((notice) => (
                <li key={notice}>{tPrepaid(`purchase.notice.${notice}`)}</li>
              ))}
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
        <Card variant="outlined">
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
            <InvoiceFields />
            <Divider flexItem />
            <Typography color="textSecondary" variant="body2">
              {tPrepaid("purchase.credit")}
            </Typography>
          </StyledCardContent>
        </Card>
        {isSubmitting && busyDeadline && (
          <SubmissionBusyAlert deadline={busyDeadline} />
        )}
        <Button
          endIcon={<CreditCard />}
          fullWidth
          loading={isSubmitting || isRedirecting}
          loadingPosition="end"
          size="large"
          type="submit"
          variant="contained"
        >
          {tPrepaid("purchase.submit")}
        </Button>
      </FormBox>
    </FormProvider>
  );
};

export default PrepaidPurchase;
