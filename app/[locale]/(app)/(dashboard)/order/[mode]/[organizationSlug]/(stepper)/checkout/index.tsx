"use client";

import dayjs, { type Dayjs } from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { type CountryCode, parsePhoneNumberWithError } from "libphonenumber-js";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useParams, useSearchParams } from "next/navigation";
import { useSnackbar } from "notistack";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR, { useSWRConfig } from "swr";
import useSWRImmutable from "swr/immutable";
import useSWRMutation from "swr/mutation";

import {
  type CarrierType,
  CUSTOMER_ADDR_MAX_LENGTH,
  CUSTOMER_NAME_MAX_LENGTH,
  type CustomerPaymentFormValues,
  type InvoiceType,
  useCustomerPaymentFormSchema,
} from "./definitions";

import CartAccordion from "@/components/CartAccordion";
import CountryAutocomplete from "@/components/CountryAutocomplete";
import CouponAutocomplete from "@/components/CouponAutocomplete";
import DonateCodeAutocomplete from "@/components/DonateCodeAutocomplete";
import FormBox from "@/components/FormBox";
import { StyledCardContent } from "@/components/FormCard";
import ListRadioGroup from "@/components/ListRadioGroup";
import SharedCartList from "@/components/SharedCartList";
import TextMaskCustom from "@/components/TextMaskCustom";

import { API_ORDER_MODE, ORDER_MODE } from "@/constants/orderMode";
import { PICKUP_MINUTES_STEP } from "@/constants/pickup";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import useCartHasInvalidItems from "@/hooks/useCartHasInvalidItems";
import useCartQuote from "@/hooks/useCartQuote";
import { useOrderPath } from "@/hooks/useOrderPath";
import { usePickupLeadMinutes } from "@/hooks/usePickupLeadMinutes";
import { usePurchasedToday } from "@/hooks/usePurchasedToday";
import { useSession } from "@/hooks/useSession";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";
import { useSharedCartCheckoutLock } from "@/hooks/useSharedCartCheckoutLock";

import { useRouter } from "@/i18n/navigation";

import {
  Business,
  CreditCard,
  Payments,
  Person,
  ShoppingCart,
  TaskAlt,
  VolunteerActivism,
} from "@mui/icons-material";
import {
  Alert,
  Button,
  Card,
  CircularProgress,
  Divider,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import type { TimeView } from "@mui/x-date-pickers/models";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";
import { useTablet } from "@/providers/tablet-provider";

import type {
  ValidateCouponDto,
  ValidateCouponResponse,
} from "@/types/coupons";
import type {
  CheckBarcodeEcpayDto,
  CheckBarcodeEcpayResponse,
  CheckoutEcpayDto,
  CheckoutEcpayResponse,
} from "@/types/ecpay";
import type { BusinessInfoResponse } from "@/types/gcis";
import type {
  CreateOrderDto,
  CreateOrderPayment,
  CreateOrderResponse,
  PaymentAvailability,
} from "@/types/orders";
import type { OrganizationResponse } from "@/types/organizations";
import type { RouteParams } from "@/types/routeParams";

import { enableAlerts } from "@/utils/alerts";
import { formatFullName } from "@/utils/auth";
import {
  BUSINESS_NUMBER_PATTERN,
  isValidBusinessNumber,
} from "@/utils/businessNumber";
import { getPhoneDefaults, getPhoneFormatting } from "@/utils/countries";
import { ecpayLanguages, submitEcpayCheckout } from "@/utils/ecpay";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, sendRequest } from "@/utils/fetcher";
import { getCartAvailableHours } from "@/utils/menus";
import {
  getPickupWindow,
  hasPickupTimeInHour,
  hasPickupTimeInWindow,
  hasPickupTimeOnDate,
  isPickupTime,
} from "@/utils/pickup";
import {
  canCheckOutSharedCart,
  getCheckoutHolder,
  toCartItem,
} from "@/utils/sharedCarts";
import { rememberTabletOrder } from "@/utils/tablet";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const StyledTypography = styled(Typography)({
  alignSelf: "flex-start",
  fontWeight: "bold",
});

const StyledGrid = styled(Grid)({
  width: "100%",
});

const StyledStack = styled(Stack)({
  justifyContent: "space-between",
});

const PaymentImage = ({ method }: { method: CreateOrderPayment }) => (
  <Image
    alt={method}
    height={20}
    src={`/icons/payment/${method}.svg`}
    style={{ height: 20, objectFit: "contain", width: 20 }}
    unoptimized
    width={20}
  />
);

const INVOICE_TYPES: { icon: React.ElementType; type: InvoiceType }[] = [
  { icon: Person, type: "personal" },
  { icon: Business, type: "company" },
  { icon: VolunteerActivism, type: "donate" },
];

const CARRIER_TYPES: CarrierType[] = ["none", "mobile", "certificate"];

interface OrderModeOrganizationSlugCheckoutProps {
  organization: OrganizationResponse;
  paymentMethods: PaymentAvailability[];
}

const OrderModeOrganizationSlugCheckout = ({
  organization,
  paymentMethods,
}: OrderModeOrganizationSlugCheckoutProps) => {
  const tablet = useTablet();

  const signedInSession = useSession();
  const session = tablet ? null : signedInSession;

  const {
    cartItemsList,
    checkoutKey,
    isCartEmpty,
    renewCheckoutKey,
    setLastOrderId,
  } = useCartStore((state) => state);

  const { menu } = useMenuStore((state) => state);

  const hasInvalidItems = useCartHasInvalidItems();
  const { isQuoted } = useCartQuote();

  const { refreshPurchasedToday } = usePurchasedToday();

  const [isRedirecting, setIsRedirecting] = useState(false);
  const [submittedOrderPath, setSubmittedOrderPath] = useState<string | null>(
    null,
  );

  // https://nextjs.org/docs/app/guides/preserving-ui-state
  useLayoutEffect(
    () => () => {
      setIsRedirecting(false);
      setSubmittedOrderPath(null);
    },
    [],
  );

  const joinedSharedCart = useJoinedSharedCart();
  const sharedCartItems = joinedSharedCart?.items;
  const orderItems = useMemo(
    () => sharedCartItems?.map(toCartItem) ?? cartItemsList,
    [cartItemsList, sharedCartItems],
  );
  const [sharedCartOrderKey, setSharedCartOrderKey] = useState(() =>
    crypto.randomUUID(),
  );
  const orderKey = joinedSharedCart ? sharedCartOrderKey : checkoutKey;

  const { sendAction } = useSharedCartAction();
  const isSharedCartCheckoutHolder = useSharedCartCheckoutLock(
    joinedSharedCart,
    !isRedirecting,
  );

  const { enqueueSnackbar } = useSnackbar();

  const customerPaymentFormSchema = useCustomerPaymentFormSchema(
    organization,
    orderItems,
  );

  const locale = useLocale();

  const phoneDefaults = getPhoneDefaults(session?.user.phoneNumber, locale);

  const {
    clearErrors,
    control,
    formState: { errors, isSubmitted, isSubmitting },
    handleSubmit,
    register,
    setError,
    setValue,
    trigger: triggerValidation,
  } = useForm<CustomerPaymentFormValues>({
    defaultValues: {
      coupon: "",
      customer: {
        countryCode: phoneDefaults.countryCode,
        email: session?.user.email || "",
        name: session
          ? formatFullName(
              session.user.lang,
              session.user.firstName,
              session.user.lastName,
            )
          : "",
        remark: "",
        telephone: phoneDefaults.telephone,
      },
      invoice: {
        carrierType: "",
        carrierNum: "",
        customerAddr: "",
        customerIdentifier: "",
        customerName: "",
        donateCode: "",
        type: null,
      },
      payment: null,
      pickupTime: "",
    },
    resolver: zodResolver(customerPaymentFormSchema),
  });

  const [
    couponCode,
    countryCode,
    email,
    telephone,
    carrierType,
    customerAddr,
    customerIdentifier,
    customerName,
    donateCode,
    invoiceType,
    payment,
    pickupTime,
  ] = useWatch({
    control,
    name: [
      "coupon",
      "customer.countryCode",
      "customer.email",
      "customer.telephone",
      "invoice.carrierType",
      "invoice.customerAddr",
      "invoice.customerIdentifier",
      "invoice.customerName",
      "invoice.donateCode",
      "invoice.type",
      "payment",
      "pickupTime",
    ],
  });

  const { mask, placeholder } = getPhoneFormatting(countryCode);

  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();
  const isPickup = mode === ORDER_MODE.Pickup;
  const orderPath = useOrderPath();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const query = search ? `?${search}` : "";

  const cartAvailableHours = useMemo(
    () =>
      getCartAvailableHours(menu, orderItems).map(
        ({ availableHours }) => availableHours,
      ),
    [menu, orderItems],
  );

  // 每次 render 重算會讓下方的區間掃描永遠無法快取，只在有機會過期的時機推進
  const [now, setNow] = useState(() => dayjs().tz(STORE_TIMEZONE));
  const { pickupLeadMinutes, refreshPickupLeadMinutes } = usePickupLeadMinutes(
    organization,
    orderItems,
  );
  const handleRefreshNow = () => {
    setNow(dayjs().tz(STORE_TIMEZONE));
    refreshPickupLeadMinutes();
  };

  const pickupWindow = useMemo(
    () => getPickupWindow(organization, now, pickupLeadMinutes),
    [now, organization, pickupLeadMinutes],
  );

  // MUI 以 callback 的 identity 當快取鍵，每次 render 換新的會讓整個月曆重掃
  const isPickupTimeAllowed = useCallback(
    (at: Dayjs) => isPickupTime(pickupWindow, cartAvailableHours, at),
    [cartAvailableHours, pickupWindow],
  );

  const pickupUnavailableReason = useMemo(() => {
    if (!isPickup) return null;

    if (!hasPickupTimeInWindow(pickupWindow, [])) return "storeUnavailable";

    return hasPickupTimeInWindow(pickupWindow, cartAvailableHours)
      ? null
      : "itemsConflict";
  }, [cartAvailableHours, isPickup, pickupWindow]);

  const handleDisableDate = useCallback(
    (date: Dayjs) =>
      !hasPickupTimeOnDate(pickupWindow, cartAvailableHours, date),
    [cartAvailableHours, pickupWindow],
  );

  const handleDisableTime = useCallback(
    (value: Dayjs, view: TimeView) =>
      view === "hours"
        ? !hasPickupTimeInHour(pickupWindow, cartAvailableHours, value)
        : !isPickupTimeAllowed(value),
    [cartAvailableHours, isPickupTimeAllowed, pickupWindow],
  );

  const router = useRouter();

  // https://developer.mozilla.org/en-US/docs/Web/API/Window/pageshow_event
  useEffect(() => {
    const handlePageShow = ({ persisted }: PageTransitionEvent) => {
      if (persisted && submittedOrderPath) router.replace(submittedOrderPath);
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [router, submittedOrderPath]);

  const { trigger: triggerEcpay } = useSWRMutation(
    "/api/ecpay",
    sendRequest<CheckoutEcpayResponse, CheckoutEcpayDto>(),
    { onError: () => {} },
  );

  const { trigger: triggerCheckBarcode } = useSWRMutation(
    "/api/ecpay/check-barcode",
    sendRequest<CheckBarcodeEcpayResponse, CheckBarcodeEcpayDto>(),
    { onError: () => {} },
  );

  const { trigger: triggerOrder } = useSWRMutation(
    `/api/organizations/${String(organizationSlug)}/orders`,
    sendRequest<CreateOrderResponse, CreateOrderDto>({
      ...(orderKey && { headers: { "Idempotency-Key": orderKey } }),
    }),
    { onError: () => {} },
  );

  const shouldFetch =
    invoiceType === "company" && isValidBusinessNumber(customerIdentifier);

  const isEmailRequired = !!invoiceType && !telephone;
  const isTelephoneRequired = isPickup || (!!invoiceType && !email);

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");
  const tValidation = useTranslations("validation");

  const fillBusinessInfo = (
    { address, name }: Pick<BusinessInfoResponse, "address" | "name">,
    options: { shouldValidate: boolean },
  ) => {
    setValue("invoice.customerAddr", address, options);
    setValue("invoice.customerName", name, options);
    // setValue 不受 maxLength 限制，超長的登記資料要馬上標出來讓使用者縮短
    const overflowing = [
      ...(address.trim().length > CUSTOMER_ADDR_MAX_LENGTH
        ? (["invoice.customerAddr"] as const)
        : []),
      ...(name.trim().length > CUSTOMER_NAME_MAX_LENGTH
        ? (["invoice.customerName"] as const)
        : []),
    ];
    if (overflowing.length) void triggerValidation(overflowing);
  };

  const [businessInfoIdentifier, setBusinessInfoIdentifier] = useState("");

  // https://swr.vercel.app/docs/advanced/cache#access-current-cache-provider
  const { cache, mutate } = useSWRConfig();

  // https://swr.vercel.app/docs/revalidation#disable-automatic-revalidations
  const {
    data: businessInfo,
    error: businessInfoError,
    isLoading: isBusinessInfoLoading,
  } = useSWRImmutable<BusinessInfoResponse, FetchError>(
    shouldFetch ? `/api/gcis/${customerIdentifier}` : null,
    {
      onError: () => {
        if (isSubmitted)
          void triggerValidation([
            "invoice.customerAddr",
            "invoice.customerName",
          ]);
      },
      onSuccess: (data) =>
        fillBusinessInfo(data, { shouldValidate: isSubmitted }),
      shouldRetryOnError: false,
    },
  );

  const businessInfoErrorMessage =
    !!businessInfoError &&
    !customerName.trim() &&
    getErrorMessage(businessInfoError);
  const isBusinessInfoNotFound =
    !!businessInfoErrorMessage && businessInfoError?.status === 404;

  const {
    data: coupon,
    error: couponError,
    isLoading: isValidatingCoupon,
  } = useSWR<ValidateCouponResponse>(
    couponCode && orderItems.length
      ? [
          `/api/organizations/${String(organizationSlug)}/coupons/validate`,
          couponCode,
          orderItems,
          API_ORDER_MODE[mode],
        ]
      : null,
    ([url, code, items, mode]: [
      string,
      string,
      ValidateCouponDto["items"],
      ValidateCouponDto["mode"],
    ]) =>
      sendRequest<ValidateCouponResponse, ValidateCouponDto>()(url, {
        arg: { code, items, mode },
      }),
    { onError: () => {}, shouldRetryOnError: false },
  );

  const refreshCoupons = () =>
    void mutate(
      (key) =>
        (typeof key === "string" &&
          key.startsWith(
            `/api/organizations/${organizationSlug}/coupons/available?`,
          )) ||
        (Array.isArray(key) &&
          key[0] === `/api/organizations/${organizationSlug}/coupons/validate`),
    );

  const appliedCoupon = (!couponError && coupon) || null;
  const isCouponUnresolved = !!couponCode && !appliedCoupon;

  const paymentOptions = [
    {
      icon: <Payments fontSize="small" />,
      id: "Cash",
      label: tOrder("checkout.payment.Cash"),
    },
    {
      icon: <CreditCard fontSize="small" />,
      id: "Credit",
      label: tOrder("checkout.payment.Credit"),
    },
    {
      icon: <PaymentImage method="ApplePay" />,
      id: "ApplePay",
      label: tOrder("checkout.payment.ApplePay"),
    },
    {
      icon: <PaymentImage method="TWQR" />,
      id: "TWQR",
      label: tOrder("checkout.payment.TWQR"),
    },
    {
      icon: <PaymentImage method="WeiXin" />,
      id: "WeiXin",
      label: tOrder("checkout.payment.WeiXin"),
    },
    {
      icon: <PaymentImage method="iPASS" />,
      id: "iPASS",
      label: tOrder("checkout.payment.iPASS"),
    },
    {
      icon: <PaymentImage method="Jkopay" />,
      id: "Jkopay",
      label: tOrder("checkout.payment.Jkopay"),
    },
  ];

  const onSubmit = handleSubmit(async ({ customer, invoice, payment }) => {
    if (!payment || !invoice.type) return;

    const carrier = invoice.type === "personal" ? invoice.carrierType : "";
    const company = invoice.type === "company" ? invoice : null;

    if (carrier === "mobile") {
      const barcode = await triggerCheckBarcode({
        barCode: invoice.carrierNum,
      }).catch(() => null);

      if (barcode && !barcode.isExist) {
        setError("invoice.carrierNum", {
          message: tValidation("carrierNum.mobile.notFound"),
        });

        return;
      }
    }

    let completePath: string | null = null;

    try {
      if (joinedSharedCart) await sendAction("POST", "checkout");

      const order = await triggerOrder({
        customer: {
          email: customer.email || undefined,
          name: customer.name,
          remark: customer.remark || undefined,
          telephone: customer.telephone
            ? parsePhoneNumberWithError(
                customer.telephone,
                customer.countryCode as CountryCode,
              ).number
            : undefined,
        },
        discountCode: appliedCoupon?.code,
        invoice: {
          carrierType: carrier && carrier !== "none" ? carrier : undefined,
          carrierNum:
            carrier === "mobile" || carrier === "certificate"
              ? invoice.carrierNum
              : undefined,
          customerAddr: company?.customerAddr || undefined,
          customerIdentifier: company?.customerIdentifier || undefined,
          customerName: company?.customerName || undefined,
          donateCode:
            invoice.type === "donate" ? invoice.donateCode : undefined,
          type: invoice.type,
        },
        ...(joinedSharedCart ? { sharedCart: true } : { items: cartItemsList }),
        mode: API_ORDER_MODE[mode],
        partySize: Number(searchParams.get("partySize")) || undefined,
        payment,
        pickupTime: pickupTime || undefined,
        tableNumber: Number(searchParams.get("tableNumber")) || undefined,
      });

      if (joinedSharedCart) setSharedCartOrderKey(crypto.randomUUID());
      else setLastOrderId(order.id);
      if (tablet) rememberTabletOrder(order.id);
      refreshPurchasedToday();

      const completeSearchParams = new URLSearchParams(search);
      completeSearchParams.set("orderId", order.id);
      completeSearchParams.set("accessToken", order.accessToken);
      completePath = `${orderPath}/complete?${completeSearchParams}`;

      setIsRedirecting(true);

      if (payment === "Cash" || order.orderStatus !== "OrderPaymentDue") {
        router.replace(completePath);

        return;
      }

      if (order.paymentIntegration === "embedded") {
        router.replace(`${completePath}&pay=1`);

        return;
      }

      const baseUrl = process.env.NEXT_PUBLIC_NEXT_URL;
      const completeUrl = `${baseUrl}/${locale}${completePath}`;

      const dto: CheckoutEcpayDto = {
        accessToken: order.accessToken,
        returnUrl: completeUrl,
        Language: ecpayLanguages[locale],
        orderId: order.id,
        TradeDesc: tOrder("checkout.tradeDesc"),
      };

      const ecpayCheckout = await triggerEcpay(dto);
      setSubmittedOrderPath(completePath);
      submitEcpayCheckout(ecpayCheckout);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      handleRefreshNow();
      refreshPurchasedToday();
      // 沒收到回應時訂單可能已建立並用掉券，重新驗證會擋住用同一把 key 重送
      if (!completePath && (error as FetchError).status === 400)
        refreshCoupons();

      if (completePath) router.replace(completePath);
      else if (!joinedSharedCart && (error as FetchError).status === 409)
        renewCheckoutKey();
    }
  }, handleRefreshNow);

  return (
    <FormBox onSubmit={onSubmit}>
      <Card variant="outlined">
        {joinedSharedCart ? (
          <StyledCardContent>
            {!isRedirecting &&
              !isSharedCartCheckoutHolder &&
              !getCheckoutHolder(joinedSharedCart) && (
                <Alert severity="warning">
                  {tOrder("sharedCart.checkoutExpired")}
                </Alert>
              )}
            <SharedCartList
              coupon={appliedCoupon}
              sharedCart={joinedSharedCart}
            />
          </StyledCardContent>
        ) : (
          <CartAccordion
            coupon={appliedCoupon}
            couponUnresolved={isCouponUnresolved}
            defaultExpanded={false}
            showExpectedPoints={!tablet}
            variant="elevation"
          />
        )}
        <Divider />
        <StyledCardContent>
          <TextField
            error={!!errors.customer?.remark}
            fullWidth
            helperText={errors.customer?.remark?.message}
            label={`${tOrder("checkout.customer.remark.label")} ${tCommon("optional")}`}
            maxRows={4}
            multiline
            placeholder={tOrder("checkout.customer.remark.placeholder")}
            slotProps={{
              htmlInput: {
                maxLength: 160,
              },
            }}
            {...register("customer.remark")}
          />
          <CouponAutocomplete
            disabled={!orderItems.length}
            error={!!couponError}
            helperText={couponError && getErrorMessage(couponError)}
            label={`${tOrder("checkout.coupon.label")} ${tCommon("optional")}`}
            loading={isValidatingCoupon}
            placeholder={tOrder("checkout.coupon.placeholder")}
            value={couponCode}
            {...register("coupon")}
          />
        </StyledCardContent>
      </Card>
      <Card variant="outlined">
        <StyledCardContent>
          <StyledTypography color="textSecondary" variant="subtitle2">
            {tOrder("checkout.title")}
          </StyledTypography>
          <TextField
            autoComplete={tablet ? "off" : "name"}
            error={!!errors.customer?.name}
            fullWidth
            helperText={errors.customer?.name?.message}
            label={tOrder("checkout.customer.name.label")}
            placeholder={tOrder("checkout.customer.name.placeholder")}
            required
            {...register("customer.name")}
          />
          <StyledGrid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <CountryAutocomplete
                error={!!errors.customer?.countryCode}
                helperText={errors.customer?.countryCode?.message}
                label={tOrder("checkout.customer.countryCode.label")}
                placeholder={tOrder(
                  "checkout.customer.countryCode.placeholder",
                )}
                required
                value={countryCode}
                {...register("customer.countryCode")}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                {...register("customer.telephone")}
                autoComplete={tablet ? "off" : "tel"}
                error={!!errors.customer?.telephone}
                fullWidth
                helperText={errors.customer?.telephone?.message}
                label={`${tOrder("checkout.customer.telephone.label")}${isTelephoneRequired ? "" : ` ${tCommon("optional")}`}`}
                onChange={(e) => {
                  setValue("customer.telephone", e.target.value, {
                    shouldValidate: isSubmitted,
                  });
                  if (isSubmitted) void triggerValidation("customer.email");
                }}
                required={isTelephoneRequired}
                slotProps={{
                  input: {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    inputComponent: TextMaskCustom as any,
                    inputProps: { mask, placeholder },
                  },
                }}
                type="tel"
                value={telephone}
              />
            </Grid>
          </StyledGrid>
          <TextField
            {...register("customer.email")}
            autoComplete={tablet ? "off" : "email"}
            error={!!errors.customer?.email}
            fullWidth
            helperText={errors.customer?.email?.message}
            label={
              isEmailRequired
                ? tOrder("checkout.customer.email.label")
                : `${tOrder("checkout.customer.email.label")} ${tCommon("optional")}`
            }
            onChange={(e) => {
              setValue("customer.email", e.target.value, {
                shouldValidate: isSubmitted,
              });
              if (isSubmitted) void triggerValidation("customer.telephone");
            }}
            placeholder={tOrder("checkout.customer.email.placeholder")}
            required={isEmailRequired}
            type="email"
            value={email}
          />
          {isPickup && (
            <>
              <Divider flexItem />
              <DateTimePicker
                disablePast
                label={tOrder("checkout.pickupTime.label")}
                maxDateTime={pickupWindow.to}
                minDateTime={pickupWindow.from}
                minutesStep={PICKUP_MINUTES_STEP}
                onChange={(value) =>
                  setValue(
                    "pickupTime",
                    value?.isValid()
                      ? value.second(0).millisecond(0).toISOString()
                      : "",
                    {
                      shouldValidate: isSubmitted,
                    },
                  )
                }
                onOpen={handleRefreshNow}
                shouldDisableDate={handleDisableDate}
                shouldDisableTime={handleDisableTime}
                skipDisabled
                slotProps={{
                  field: { clearable: true },
                  textField: {
                    error: !!pickupUnavailableReason || !!errors.pickupTime,
                    fullWidth: true,
                    helperText: pickupUnavailableReason
                      ? tValidation(`pickupTime.${pickupUnavailableReason}`)
                      : errors.pickupTime?.message,
                    required: true,
                  },
                }}
                timeSteps={{ minutes: PICKUP_MINUTES_STEP }}
                timezone={STORE_TIMEZONE}
                value={pickupTime ? dayjs(pickupTime).tz(STORE_TIMEZONE) : null}
              />
            </>
          )}
          <Divider flexItem />
          <ListRadioGroup
            error={!!errors.invoice?.type}
            helperText={errors.invoice?.type?.message}
            inputRef={register("invoice.type").ref}
            label={tOrder("checkout.invoice.title")}
            onChange={(_, value) => {
              setValue("invoice.type", value as InvoiceType, {
                shouldValidate: isSubmitted,
              });
              if (isSubmitted)
                void triggerValidation([
                  "customer.email",
                  "customer.telephone",
                ]);
            }}
            options={INVOICE_TYPES.map(({ icon: Icon, type }) => ({
              icon: <Icon fontSize="small" />,
              label: tOrder(`checkout.invoice.${type}`),
              value: type,
            }))}
            value={invoiceType || ""}
          />
          {invoiceType === "personal" && (
            <TextField
              error={!!errors.invoice?.carrierType}
              fullWidth
              helperText={errors.invoice?.carrierType?.message}
              label={tOrder("checkout.invoice.carrierType.label")}
              onChange={(e) => {
                setValue("invoice.carrierType", e.target.value as CarrierType, {
                  shouldValidate: isSubmitted,
                });
              }}
              required
              select
              slotProps={{
                inputLabel: { shrink: true },
                select: {
                  displayEmpty: true,
                  renderValue: (selected) =>
                    selected ? (
                      tOrder(`checkout.invoice.${selected as CarrierType}`)
                    ) : (
                      <em>
                        {tOrder("checkout.invoice.carrierType.placeholder")}
                      </em>
                    ),
                },
              }}
              value={carrierType}
            >
              <MenuItem disabled value="">
                <em>{tOrder("checkout.invoice.carrierType.placeholder")}</em>
              </MenuItem>
              {CARRIER_TYPES.map((type) => (
                <MenuItem key={type} value={type}>
                  {tOrder(`checkout.invoice.${type}`)}
                </MenuItem>
              ))}
            </TextField>
          )}
          {invoiceType === "personal" &&
            (carrierType === "mobile" || carrierType === "certificate") && (
              <TextField
                error={!!errors.invoice?.carrierNum}
                fullWidth
                helperText={errors.invoice?.carrierNum?.message}
                label={tOrder("checkout.invoice.carrierNum")}
                required
                slotProps={{
                  input: {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    inputComponent: TextMaskCustom as any,
                    inputProps: {
                      mask:
                        carrierType === "mobile"
                          ? "/*******"
                          : "aa00000000000000",
                      placeholder:
                        carrierType === "mobile"
                          ? "/AB12345"
                          : "AB12345678901234",
                      uppercase: true,
                    },
                  },
                }}
                {...register("invoice.carrierNum")}
              />
            )}
          {invoiceType === "company" && (
            <>
              <TextField
                error={
                  !!errors.invoice?.customerIdentifier || isBusinessInfoNotFound
                }
                fullWidth
                helperText={
                  errors.invoice?.customerIdentifier?.message ||
                  businessInfoErrorMessage
                }
                label={tOrder("checkout.invoice.customerIdentifier")}
                required
                slotProps={{
                  input: {
                    endAdornment: isBusinessInfoLoading && (
                      <CircularProgress size={20} />
                    ),
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    inputComponent: TextMaskCustom as any,
                    inputProps: {
                      inputMode: "numeric",
                      mask: "00000000",
                      placeholder: "12345675",
                    },
                  },
                }}
                {...register("invoice.customerIdentifier", {
                  onChange: (event) => {
                    const nextIdentifier = event.target.value;
                    if (
                      isSubmitted ||
                      BUSINESS_NUMBER_PATTERN.test(nextIdentifier)
                    )
                      void triggerValidation("invoice.customerIdentifier");
                    else clearErrors("invoice.customerIdentifier");
                    if (
                      !isValidBusinessNumber(nextIdentifier) ||
                      nextIdentifier === businessInfoIdentifier
                    )
                      return;
                    setBusinessInfoIdentifier(nextIdentifier);
                    const nextBusinessInfo: BusinessInfoResponse | undefined =
                      cache.get(`/api/gcis/${nextIdentifier}`)?.data;
                    if (nextBusinessInfo)
                      return fillBusinessInfo(nextBusinessInfo, {
                        shouldValidate: isSubmitted,
                      });
                    // 查詢結果回來前不驗證，否則送出過後會先閃出必填錯誤
                    fillBusinessInfo(
                      { address: "", name: "" },
                      { shouldValidate: false },
                    );
                    clearErrors([
                      "invoice.customerAddr",
                      "invoice.customerName",
                    ]);
                  },
                })}
              />
              {shouldFetch && (
                <>
                  <TextField
                    error={!!errors.invoice?.customerName}
                    fullWidth
                    helperText={errors.invoice?.customerName?.message}
                    label={tOrder("checkout.invoice.customerName")}
                    required
                    slotProps={{
                      htmlInput: { maxLength: CUSTOMER_NAME_MAX_LENGTH },
                      input: {
                        readOnly:
                          !businessInfoError &&
                          (businessInfo?.name.trim().length ?? 0) <=
                            CUSTOMER_NAME_MAX_LENGTH,
                      },
                      // https://mui.com/material-ui/react-text-field/#shrink
                      inputLabel: { shrink: !!customerName || undefined },
                    }}
                    {...register("invoice.customerName")}
                  />
                  <TextField
                    error={!!errors.invoice?.customerAddr}
                    fullWidth
                    helperText={errors.invoice?.customerAddr?.message}
                    label={tOrder("checkout.invoice.customerAddr")}
                    required
                    slotProps={{
                      htmlInput: { maxLength: CUSTOMER_ADDR_MAX_LENGTH },
                      input: {
                        readOnly:
                          !businessInfoError &&
                          (businessInfo?.address.trim().length ?? 0) <=
                            CUSTOMER_ADDR_MAX_LENGTH,
                      },
                      inputLabel: { shrink: !!customerAddr || undefined },
                    }}
                    {...register("invoice.customerAddr")}
                  />
                </>
              )}
            </>
          )}
          {invoiceType === "donate" && (
            <DonateCodeAutocomplete
              error={!!errors.invoice?.donateCode}
              helperText={errors.invoice?.donateCode?.message}
              label={tOrder("checkout.invoice.donateCode.label")}
              placeholder={tOrder("checkout.invoice.donateCode.placeholder")}
              required
              value={donateCode}
              {...register("invoice.donateCode")}
            />
          )}
          <Divider flexItem />
          <ListRadioGroup
            error={!!errors.payment}
            helperText={errors.payment?.message}
            inputRef={register("payment").ref}
            label={tOrder("checkout.paymentMethod")}
            onChange={(_, value) =>
              setValue("payment", value as CreateOrderPayment, {
                shouldValidate: isSubmitted,
              })
            }
            options={paymentOptions.map(({ icon, id, label }) => {
              const unavailableReason = paymentMethods.find(
                ({ paymentMethod }) => paymentMethod === id,
              )?.unavailableReason;

              return {
                disabled: !!unavailableReason,
                disabledReason: unavailableReason
                  ? tOrder(
                      `checkout.payment.unavailableReason.${unavailableReason}`,
                    )
                  : undefined,
                icon,
                label,
                value: id,
              };
            })}
            value={payment || ""}
          />
        </StyledCardContent>
      </Card>
      <StyledStack direction="row">
        <Button
          disabled={isSubmitting || isRedirecting}
          onClick={() => router.push(`${orderPath}/cart${query}`)}
          startIcon={<ShoppingCart />}
          variant="outlined"
        >
          {tOrder("checkout.back")}
        </Button>
        {/* 不能因 pickupUnavailableReason 而 disable：now 只在送出被擋時推進，擋住送出等於讓過期的區間再也回不來 */}
        <Button
          disabled={
            (joinedSharedCart
              ? !isSharedCartCheckoutHolder ||
                !canCheckOutSharedCart(joinedSharedCart)
              : isCartEmpty || hasInvalidItems || !isQuoted) ||
            isCouponUnresolved
          }
          endIcon={<TaskAlt />}
          loading={isSubmitting || isRedirecting}
          loadingPosition="end"
          onClick={tablet ? undefined : enableAlerts}
          type="submit"
          variant="contained"
        >
          {tOrder("checkout.placeOrder")}
        </Button>
      </StyledStack>
    </FormBox>
  );
};

export default OrderModeOrganizationSlugCheckout;
