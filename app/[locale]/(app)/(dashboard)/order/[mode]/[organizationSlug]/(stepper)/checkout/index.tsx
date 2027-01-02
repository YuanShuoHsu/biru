"use client";

import dayjs, { type Dayjs } from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useParams, useSearchParams } from "next/navigation";
import { useSnackbar } from "notistack";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import useSWR, { useSWRConfig } from "swr";
import useSWRMutation from "swr/mutation";

import {
  type CustomerPaymentFormValues,
  useCustomerPaymentFormSchema,
} from "./definitions";
import PrepaidTickets from "./PrepaidTickets";
import TabletMember from "./TabletMember";

import BottomBar from "@/components/BottomBar";
import BackButton from "@/components/BottomBar/BackButton";
import NextButton from "@/components/BottomBar/NextButton";
import CartAccordion from "@/components/CartAccordion";
import ContactFields from "@/components/ContactFields";
import CouponAutocomplete from "@/components/CouponAutocomplete";
import FormBox from "@/components/FormBox";
import { StyledCardContent } from "@/components/FormCard";
import InvoiceFields from "@/components/InvoiceFields";
import ListRadioGroup from "@/components/ListRadioGroup";
import OrderPrepEstimateChip from "@/components/OrderPrepEstimateChip";
import ReferralCodeButton from "@/components/ReferralCodeButton";
import SharedCartList from "@/components/SharedCartList";
import SubmissionBusyAlert from "@/components/SubmissionBusyAlert";

import { API_ORDER_MODE, ORDER_MODE } from "@/constants/orderMode";
import { PICKUP_MINUTES_STEP } from "@/constants/pickup";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { type BusyRetry, useBusyRetry } from "@/hooks/useBusyRetry";
import useCartHasInvalidItems from "@/hooks/useCartHasInvalidItems";
import { useCartOrderItems } from "@/hooks/useCartOrderItems";
import useCartQuote, { PROMOTION_REFRESH_MS } from "@/hooks/useCartQuote";
import { useCheckMobileCarrier } from "@/hooks/useCheckMobileCarrier";
import { useFocusFirstError } from "@/hooks/useFocusFirstError";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMyReferral } from "@/hooks/useMyReferral";
import { useNewCustomerOffer } from "@/hooks/useNewCustomerOffer";
import { useOrderPath } from "@/hooks/useOrderPath";
import { usePickupLeadMinutes } from "@/hooks/usePickupLeadMinutes";
import { usePurchasedToday } from "@/hooks/usePurchasedToday";
import { useReturnToSharedCart } from "@/hooks/useReturnToSharedCart";
import { useSession } from "@/hooks/useSession";
import { sharedCartKey } from "@/hooks/useSharedCart";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";
import { useSharedCartCheckoutLock } from "@/hooks/useSharedCartCheckoutLock";

import { useRouter } from "@/i18n/navigation";

import { CreditCard, Payments, Schedule } from "@mui/icons-material";
import {
  Alert,
  Button,
  Card,
  Divider,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import type { TimeView } from "@mui/x-date-pickers/models";

import { useCartStore } from "@/providers/cart-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";
import { useTablet } from "@/providers/tablet-provider";

import type {
  ValidateCouponDto,
  ValidateCouponResponse,
} from "@/types/coupons";
import type { CheckoutDefaults } from "@/types/checkoutDefaults";
import type { CheckoutEcpayDto, CheckoutEcpayResponse } from "@/types/ecpay";
import type { TabletMemberGrant } from "@/types/memberBarcodes";
import type {
  CreateOrderDto,
  CreateOrderPayment,
  CreateOrderResponse,
  PaymentAvailability,
} from "@/types/orders";
import type { OrganizationResponse } from "@/types/organizations";
import type { RouteParams } from "@/types/routeParams";

import { enableAlerts } from "@/utils/alerts";
import { isServerBusy, isUnconfirmed } from "@/utils/busyRetry";
import {
  getCustomerInvoiceDefaults,
  toOrderCustomer,
  toOrderInvoice,
} from "@/utils/customerInvoice";
import { ecpayLanguages, submitEcpayCheckout } from "@/utils/ecpay";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, sendRequest } from "@/utils/fetcher";
import { getCartAvailableHours, hasPromotions } from "@/utils/menus";
import {
  getEarliestPickupTime,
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
import { rememberSharedOrder } from "@/utils/sharedOrder";
import { getSwipeBackHintKey } from "@/utils/swipeBackHint";
import { rememberTabletOrder } from "@/utils/tablet";
import { isMemberGrantError } from "@/utils/tabletMember";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ORDER_RETRY_DELAYS_MS = [1_000, 3_000];
const PICKUP_EARLIEST_REFRESH_MS = 60_000;

const StyledTypography = styled(Typography)({
  alignSelf: "flex-start",
  fontWeight: "bold",
});

const EarliestButton = styled(Button)({
  alignSelf: "flex-start",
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

interface OrderModeOrganizationSlugCheckoutProps {
  checkoutDefaults: CheckoutDefaults | null;
  organization: OrganizationResponse;
  paymentMethods: PaymentAvailability[];
}

const OrderModeOrganizationSlugCheckout = ({
  checkoutDefaults,
  organization,
  paymentMethods,
}: OrderModeOrganizationSlugCheckoutProps) => {
  const tablet = useTablet();

  const signedInSession = useSession();
  const session = tablet ? null : signedInSession;

  const { orderItems: cartOrderItems, refreshPrepaidTickets } =
    useCartOrderItems();

  const {
    addUnconfirmedOrderKey,
    cartKey: storedCartKey,
    checkoutKey,
    clearPlacedCart,
    clearUnconfirmedOrderKeys,
    deleteUnconfirmedOrderKey,
    isCartEmpty,
    lastOrderId,
    lastOrderPath,
    renewCheckoutKey,
    setPlacedOrder,
    unconfirmedOrderKeys,
  } = useCartStore((state) => state);

  const { setDialog } = useDialogStore((state) => state);
  const { menu } = useMenuStore((state) => state);

  const hasInvalidItems = useCartHasInvalidItems();

  const { refreshPurchasedToday } = usePurchasedToday();

  const [isRedirecting, setIsRedirecting] = useState(false);
  const [submittedOrderPath, setSubmittedOrderPath] = useState<string | null>(
    null,
  );
  const [submittedOffer, setSubmittedOffer] = useState<string | null>(null);

  // https://nextjs.org/docs/app/guides/preserving-ui-state
  useLayoutEffect(
    () => () => {
      setIsRedirecting(false);
      setSubmittedOffer(null);
      setSubmittedOrderPath(null);
    },
    [],
  );

  const joinedSharedCart = useJoinedSharedCart();
  useReturnToSharedCart();
  const sharedCartItems = joinedSharedCart?.items;
  const orderItems = useMemo(
    () => sharedCartItems?.map(toCartItem) ?? cartOrderItems,
    [cartOrderItems, sharedCartItems],
  );
  const [sharedCartOrderKey, setSharedCartOrderKey] = useState(() =>
    crypto.randomUUID(),
  );
  const orderKey = joinedSharedCart ? sharedCartOrderKey : checkoutKey;
  const unconfirmedKeys =
    (storedCartKey && unconfirmedOrderKeys[storedCartKey]) || [];
  const isOrderUnconfirmed = !!orderKey && unconfirmedKeys.includes(orderKey);

  const { requestAction } = useSharedCartAction();
  const isSharedCartCheckoutHolder = useSharedCartCheckoutLock(
    joinedSharedCart,
    !isRedirecting,
  );

  const { busyDeadline, startBusyRetry } = useBusyRetry();

  const { enqueueSnackbar } = useSnackbar();

  const [isFree, setIsFree] = useState(false);
  const freeOrderPayment =
    paymentMethods.find(({ unavailableReason }) => !unavailableReason)
      ?.paymentMethod ?? "Credit";

  const customerPaymentFormSchema = useCustomerPaymentFormSchema(
    organization,
    orderItems,
    isFree,
  );

  const locale = useLocale();

  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();
  const isPickup = mode === ORDER_MODE.Pickup;
  const orderPath = useOrderPath();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const query = search ? `?${search}` : "";
  const tableNumber = searchParams.get("tableNumber");
  const isDineIn = mode === ORDER_MODE.DineIn;

  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tDialog = useTranslations("dialog");
  const tOrder = useTranslations("order");
  const tValidation = useTranslations("validation");

  const lastInvoice = tablet ? undefined : checkoutDefaults?.invoice;
  const customerInvoiceDefaults = getCustomerInvoiceDefaults(
    session?.user,
    locale,
    lastInvoice,
  );

  const form = useForm<CustomerPaymentFormValues>({
    defaultValues: {
      ...customerInvoiceDefaults,
      coupon: "",
      customer: {
        ...customerInvoiceDefaults.customer,
        name:
          customerInvoiceDefaults.customer.name ||
          (isDineIn && tableNumber
            ? tOrder("mode.dineIn.tableNumber.value", { tableNumber })
            : ""),
        remark: "",
      },
      payment: null,
      pickupTime: "",
    },
    resolver: zodResolver(customerPaymentFormSchema),
    shouldFocusError: false,
  });
  const {
    control,
    formState: { errors, isSubmitted, isSubmitting },
    handleSubmit,
    register,
    setError,
    setValue,
  } = form;

  // 選時間時不能把字串轉回來的日期交給欄位，打到一半的年份會被改掉
  const [chosenPickupTime, setChosenPickupTime] = useState<Dayjs | null>(null);
  const handlePickupTimeChange = (value: Dayjs | null) => {
    setChosenPickupTime(value);
    setValue(
      "pickupTime",
      value?.isValid() ? value.second(0).millisecond(0).toISOString() : "",
      { shouldValidate: isSubmitted },
    );
  };

  // https://nextjs.org/docs/app/guides/preserving-ui-state
  useLayoutEffect(() => {
    if (!isRedirecting) return;

    return () => {
      setValue("invoice.carrierType", "");
      setValue("invoice.type", null);
      setValue("payment", null);
      setValue("pickupTime", "");
      setChosenPickupTime(null);
    };
  }, [isRedirecting, setValue]);

  const fieldsRef = useRef<HTMLDivElement>(null);
  useFocusFirstError(control, fieldsRef);

  const [chosenCoupon, email, telephone, payment, pickupTime] = useWatch({
    control,
    name: [
      "coupon",
      "customer.email",
      "customer.telephone",
      "payment",
      "pickupTime",
    ],
  });

  const [isCouponChosen, setIsCouponChosen] = useState(false);

  // 會員授權綁住核銷時的購物車，餐點一改就不能再用
  const cartKey = JSON.stringify([mode, orderItems]);
  const [confirmedMember, setConfirmedMember] = useState<{
    cartKey: string;
    grant: TabletMemberGrant;
    isApprovedOnPhone: boolean;
  } | null>(null);
  const isConfirmedCartChanged =
    !!confirmedMember && confirmedMember.cartKey !== cartKey;
  const memberGrant =
    (!isConfirmedCartChanged && confirmedMember?.grant) || null;
  // 在手機上核准的會員已經選好優惠券，不把錢包攤在店裡的螢幕上
  const isApprovedOnPhone = !!confirmedMember?.isApprovedOnPhone;

  const { formatAmount, isQuoted, revalidateQuote, total } = useCartQuote(
    memberGrant?.id,
    pickupTime || undefined,
  );

  const handleMemberGrantChange = (grant: TabletMemberGrant | null) => {
    setConfirmedMember(grant && { cartKey, grant, isApprovedOnPhone: false });
    setValue("coupon", "");
    setIsCouponChosen(false);
    setSubmittedOffer(null);
  };

  const handlePhoneApprove = (
    grant: TabletMemberGrant,
    couponCode: string | null,
  ) => {
    setConfirmedMember({ cartKey, grant, isApprovedOnPhone: true });
    setValue("coupon", couponCode ?? "", { shouldDirty: true });
    setIsCouponChosen(true);
    setSubmittedOffer(null);
  };

  const suggestedOffer = useNewCustomerOffer({
    cart: {
      items: orderItems,
      memberGrantId: isApprovedOnPhone ? undefined : memberGrant?.id,
      mode: API_ORDER_MODE[mode],
      pickupTime: pickupTime || undefined,
    },
    isSignedIn: !!session,
    organizationSlug,
  });
  const newCustomerOffer = isCouponChosen
    ? ""
    : (submittedOffer ?? suggestedOffer);
  const couponCode = chosenCoupon || newCustomerOffer;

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

  const earliestPickupTime = useMemo(
    () =>
      isPickup ? getEarliestPickupTime(pickupWindow, cartAvailableHours) : null,
    [cartAvailableHours, isPickup, pickupWindow],
  );

  useEffect(() => {
    if (!isPickup || pickupTime) return;

    const timer = setInterval(
      () => setNow(dayjs().tz(STORE_TIMEZONE)),
      PICKUP_EARLIEST_REFRESH_MS,
    );

    return () => clearInterval(timer);
  }, [isPickup, pickupTime]);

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

  const checkMobileCarrier = useCheckMobileCarrier(organizationSlug);

  const { trigger: triggerOrder } = useSWRMutation(
    `/api/organizations/${String(organizationSlug)}/orders`,
    // 重送要用同一份內容與同一把 key；等待時購物車、共享單或預購券一變，trigger 會改讀新的 key
    (
      url: string,
      {
        arg: { dto, retry },
      }: { arg: { dto: CreateOrderDto; retry: BusyRetry } },
    ) =>
      orderKey
        ? retry(
            (signal) =>
              sendRequest<CreateOrderResponse, CreateOrderDto>({
                headers: { "Idempotency-Key": orderKey },
                signal,
              })(url, { arg: dto }),
            ORDER_RETRY_DELAYS_MS,
          )
        : sendRequest<CreateOrderResponse, CreateOrderDto>()(url, { arg: dto }),
    { onError: () => {} },
  );

  const isTelephoneRequired = isPickup || !email;

  const { mutate } = useSWRConfig();

  const {
    data: coupon,
    error: couponError,
    isLoading: isValidatingCoupon,
    mutate: refreshCoupon,
  } = useSWR<ValidateCouponResponse>(
    couponCode && orderItems.length
      ? [
          `/api/organizations/${String(organizationSlug)}/coupons/validate`,
          couponCode,
          orderItems,
          API_ORDER_MODE[mode],
          memberGrant?.id,
        ]
      : null,
    ([url, code, items, mode, memberGrantId]: [
      string,
      string,
      ValidateCouponDto["items"],
      ValidateCouponDto["mode"],
      string | undefined,
    ]) =>
      sendRequest<ValidateCouponResponse, ValidateCouponDto>()(url, {
        arg: { code, items, memberGrantId, mode },
      }),
    {
      onError: () => {},
      refreshInterval:
        hasPromotions(menu) && !isOrderUnconfirmed ? PROMOTION_REFRESH_MS : 0,
      shouldRetryOnError: false,
    },
  );

  const handleCouponClear = () => {
    setValue("coupon", "", { shouldDirty: true });
    setIsCouponChosen(true);
  };

  const refreshCoupons = () =>
    void mutate(
      (key) =>
        (typeof key === "string" &&
          key.startsWith(
            `/api/organizations/${organizationSlug}/coupons/available?`,
          )) ||
        (Array.isArray(key) &&
          [
            `/api/organizations/${organizationSlug}/coupons/new-customer-suggestion`,
            `/api/organizations/${organizationSlug}/coupons/validate`,
          ].includes(key[0])),
    );

  const { data: { referral: myReferral } = {}, mutate: refreshReferral } =
    useMyReferral(!!session);

  const handleReferralBind = () => {
    void refreshReferral();
    refreshCoupons();
  };

  const appliedCoupon =
    ((!couponError || isOrderUnconfirmed) && coupon) || null;
  const isCouponUnresolved = !!couponCode && !appliedCoupon;

  const amountDue = appliedCoupon?.total ?? joinedSharedCart?.subtotal ?? total;

  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  const isNothingDue =
    (joinedSharedCart
      ? canCheckOutSharedCart(joinedSharedCart)
      : !isCartEmpty) && Number(amountDue ?? 1) === 0;
  if (isFree !== isNothingDue) setIsFree(isNothingDue);

  const unavailableReasons = new Map<
    string,
    PaymentAvailability["unavailableReason"]
  >(
    paymentMethods.map(({ paymentMethod, unavailableReason }) => [
      paymentMethod,
      unavailableReason,
    ]),
  );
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
      secondary: tOrder("checkout.payment.TWQRApps"),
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

  const getCompletePath = (orderId: string, accessToken: string) => {
    const completeSearchParams = new URLSearchParams(search);
    completeSearchParams.set("orderId", orderId);
    completeSearchParams.set("accessToken", accessToken);

    return `${orderPath}/complete?${completeSearchParams}`;
  };

  const onSubmit = handleSubmit(async ({ customer, invoice, payment }) => {
    if (!isFree && !(await checkMobileCarrier(invoice))) {
      setError("invoice.carrierNum", {
        message: tValidation("carrierNum.mobile.notFound"),
      });

      return;
    }

    let completePath: string | null = null;

    const retry = startBusyRetry();

    try {
      if (joinedSharedCart)
        await retry(() => requestAction("POST", "checkout"));

      // 訂單成立後就不再有預設的優惠，固定住才能用同一把 key 重送
      setSubmittedOffer(newCustomerOffer);

      // 等回應時重新整理頁面就不會再進到 catch，要在送出前先記下來
      if (orderKey) addUnconfirmedOrderKey(orderKey);

      const order = await triggerOrder({
        dto: {
          customer: {
            ...toOrderCustomer(customer),
            remark: customer.remark || undefined,
          },
          discountCode: appliedCoupon?.code,
          expectedTotal: amountDue,
          invoice: isFree
            ? { type: "personal" }
            : toOrderInvoice(invoice, invoice.type || "personal"),
          invoiceConsented: !isFree || undefined,
          ...(joinedSharedCart ? { sharedCart: true } : { items: orderItems }),
          memberGrantId: memberGrant?.id,
          mode: API_ORDER_MODE[mode],
          partySize: Number(searchParams.get("partySize")) || undefined,
          payment: payment ?? freeOrderPayment,
          pickupTime: pickupTime || undefined,
          tableNumber: Number(tableNumber) || undefined,
          unconfirmedIdempotencyKey: unconfirmedKeys.find(
            (key) => key !== orderKey,
          ),
        },
        retry,
      });

      const isPlaced =
        order.paymentMethod === "Cash" ||
        order.orderStatus !== "OrderPaymentDue";

      if (tablet) rememberTabletOrder(order.id);
      localStorage.removeItem(getSwipeBackHintKey());
      refreshPurchasedToday();
      void refreshPrepaidTickets();

      clearUnconfirmedOrderKeys(orderKey);

      completePath = getCompletePath(order.id, order.accessToken);

      if (joinedSharedCart) {
        setSharedCartOrderKey(crypto.randomUUID());
        if (!isPlaced) rememberSharedOrder(organizationSlug, completePath);
      } else if (isPlaced) clearPlacedCart(orderKey);
      else setPlacedOrder(order.id, completePath, orderKey);

      setIsRedirecting(true);

      if (isPlaced) {
        setValue("customer.remark", "");
        router.replace(completePath);

        return;
      }

      if (order.paymentIntegration === "embedded") {
        router.replace(`${completePath}&pay=1`);

        return;
      }

      // 整頁跳到綠界後平板的閒置計時就停了，改由客人用自己的手機付款
      if (tablet) {
        router.replace(completePath);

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

      const ecpayCheckout = await retry(() => triggerEcpay(dto));
      setSubmittedOrderPath(completePath);
      submitEcpayCheckout(ecpayCheckout);
    } catch (error) {
      const { info, status } = error as FetchError;
      if (info?.code === "orderTotalChanged") {
        clearUnconfirmedOrderKeys(orderKey);
        setSubmittedOffer(null);
        await Promise.all([
          joinedSharedCart
            ? mutate(sharedCartKey(organizationSlug))
            : revalidateQuote(),
          refreshCoupon(),
        ]);
        enqueueSnackbar(getErrorMessage(error), { variant: "warning" });

        return;
      }

      if (
        info?.code === "orderAlreadyPlaced" &&
        info.orderId &&
        info.accessToken
      ) {
        const placedPath = getCompletePath(info.orderId, info.accessToken);

        if (tablet) rememberTabletOrder(info.orderId);
        clearUnconfirmedOrderKeys(orderKey);
        setSubmittedOffer(null);
        refreshPurchasedToday();
        refreshCoupons();
        void refreshPrepaidTickets();

        // 已經告訴客人訂單成立了，再送出就是要再下一張
        if (joinedSharedCart) setSharedCartOrderKey(crypto.randomUUID());
        else {
          setPlacedOrder(
            info.orderId,
            placedPath,
            unconfirmedKeys[0] ?? orderKey,
          );
          renewCheckoutKey();
          void revalidateQuote();
        }

        setDialog({
          cancelText: tDialog("close"),
          confirmText: tAuth("orders.detail"),
          contentText: info.message,
          onConfirm: async () => router.push(placedPath),
          open: true,
          title: tOrder("checkout.alreadyPlaced.title"),
        });

        return;
      }

      if (
        info?.code === "unpaidLimitedOrder" &&
        info.orderId === lastOrderId &&
        lastOrderPath
      )
        setDialog({
          cancelText: tDialog("close"),
          confirmText: tAuth("orders.detail"),
          contentText: info.message,
          onConfirm: async () => router.push(lastOrderPath),
          open: true,
          title: tOrder("unpaidOrder.title"),
        });
      else
        enqueueSnackbar(
          !completePath && isServerBusy(error as FetchError)
            ? tOrder("checkout.busy.failed")
            : getErrorMessage(error),
          { variant: "error" },
        );
      handleRefreshNow();
      refreshPurchasedToday();
      if (isMemberGrantError(error)) handleMemberGrantChange(null);
      // 沒收到回應時訂單可能已建立並用掉券，重新驗證會擋住用同一把 key 重送
      if (
        !completePath &&
        !isUnconfirmed(error as FetchError) &&
        (status !== 429 || !isOrderUnconfirmed)
      )
        deleteUnconfirmedOrderKey(orderKey);
      if (!completePath && status === 400) {
        setSubmittedOffer(null);
        refreshCoupons();
        void refreshPrepaidTickets();
      }

      if (completePath) router.replace(completePath);
      else if (!joinedSharedCart && status === 409) {
        renewCheckoutKey();
        void revalidateQuote();
      }
    }
  }, handleRefreshNow);

  return (
    <FormProvider {...form}>
      <FormBox onSubmit={onSubmit}>
        <Card inert={isSubmitting || isRedirecting} variant="outlined">
          {joinedSharedCart ? (
            <StyledCardContent>
              {!isRedirecting &&
                !isSharedCartCheckoutHolder &&
                !getCheckoutHolder(joinedSharedCart) && (
                  <Alert severity="warning">
                    {tOrder("sharedCart.checkoutExpired")}
                  </Alert>
                )}
              {joinedSharedCart.code && (
                <Typography color="textSecondary" variant="body2">
                  {tOrder("sharedCart.code.current", {
                    code: joinedSharedCart.code,
                  })}
                </Typography>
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
              defaultExpanded
              memberGrantId={memberGrant?.id}
              pickupTime={pickupTime || undefined}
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
            {!joinedSharedCart && (
              <PrepaidTickets hasCoupon={!!appliedCoupon} />
            )}
            {tablet && (
              <TabletMember
                cart={{ items: orderItems, mode: API_ORDER_MODE[mode] }}
                isApprovedOnPhone={isApprovedOnPhone}
                isCartChanged={isConfirmedCartChanged}
                memberGrant={memberGrant}
                onApprove={handlePhoneApprove}
                onChange={handleMemberGrantChange}
                onCouponRedeem={(code) =>
                  setValue("coupon", code, { shouldDirty: true })
                }
              />
            )}
            <CouponAutocomplete
              disabled={!orderItems.length}
              discount={appliedCoupon?.discount}
              error={isCouponUnresolved && !!couponError}
              helperText={
                isCouponUnresolved &&
                couponError &&
                getErrorMessage(couponError)
              }
              label={`${tOrder("checkout.coupon.label")} ${tCommon("optional")}`}
              loading={isValidatingCoupon}
              memberGrantId={isApprovedOnPhone ? undefined : memberGrant?.id}
              placeholder={tOrder("checkout.coupon.placeholder")}
              value={couponCode}
              {...register("coupon", {
                onChange: () => setIsCouponChosen(true),
              })}
            />
            {myReferral && (
              <ReferralCodeButton
                onBind={handleReferralBind}
                referral={myReferral}
              />
            )}
          </StyledCardContent>
        </Card>
        <Card ref={fieldsRef} variant="outlined">
          <StyledCardContent>
            <StyledTypography color="textSecondary" variant="subtitle2">
              {tOrder("checkout.title")}
            </StyledTypography>
            <ContactFields
              eitherContactAccepted={!isPickup}
              emailRequired={!telephone}
              hideName={isDineIn}
              telephoneRequired={isTelephoneRequired}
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
                  onChange={handlePickupTimeChange}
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
                  value={chosenPickupTime}
                />
                {earliestPickupTime && (
                  <EarliestButton
                    onClick={() => handlePickupTimeChange(earliestPickupTime)}
                    size="small"
                    startIcon={<Schedule />}
                    variant="outlined"
                  >
                    {tOrder("checkout.pickupTime.earliest", {
                      time: format.dateTime(
                        earliestPickupTime.toDate(),
                        "dateTime",
                        { timeZone: STORE_TIMEZONE },
                      ),
                    })}
                  </EarliestButton>
                )}
              </>
            )}
            {!isFree && (
              <>
                <Divider flexItem />
                <InvoiceFields lastInvoice={lastInvoice} />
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
                  options={paymentOptions.map(
                    ({ icon, id, label, secondary }) => {
                      const unavailableReason = unavailableReasons.get(id);

                      return {
                        disabled: !!unavailableReason,
                        disabledReason: unavailableReason
                          ? tOrder(
                              `checkout.payment.unavailableReason.${unavailableReason}`,
                            )
                          : undefined,
                        icon,
                        label,
                        secondary,
                        value: id,
                      };
                    },
                  )}
                  value={payment || ""}
                />
                <Typography color="textSecondary" variant="body2">
                  {tOrder("checkout.invoice.refundConsent", {
                    action: tOrder("checkout.placeOrder"),
                  })}
                </Typography>
              </>
            )}
          </StyledCardContent>
        </Card>
        {!isPickup && (
          <OrderPrepEstimateChip
            initialEstimate={null}
            organizationSlug={organization.slug}
          />
        )}
        {isSubmitting && busyDeadline && (
          <SubmissionBusyAlert deadline={busyDeadline} />
        )}
        {isCouponUnresolved && !!couponError && (
          <Alert
            action={
              <Button color="inherit" onClick={handleCouponClear} size="small">
                {tOrder("checkout.coupon.clear")}
              </Button>
            }
            severity="warning"
          >
            {tOrder("checkout.coupon.unresolved", { code: couponCode })}
          </Alert>
        )}
        <BottomBar>
          <BackButton
            disabled={isSubmitting || isRedirecting}
            onClick={() => router.push(`${orderPath}/cart${query}`)}
          >
            {tOrder("checkout.back")}
          </BackButton>
          {/* 不能因 pickupUnavailableReason 而 disable：now 只在送出被擋時推進，擋住送出等於讓過期的區間再也回不來 */}
          <NextButton
            amount={
              joinedSharedCart
                ? formatMoney(Number(amountDue), joinedSharedCart.priceCurrency)
                : formatAmount(amountDue)
            }
            isAmountCurrent={!!joinedSharedCart || isQuoted}
            disabled={
              (joinedSharedCart
                ? !isSharedCartCheckoutHolder ||
                  !canCheckOutSharedCart(joinedSharedCart)
                : isCartEmpty ||
                  // 可能已成立的訂單用掉了預購券，重新試算會說券不夠，仍要能重送
                  (!isOrderUnconfirmed && (hasInvalidItems || !isQuoted))) ||
              isCouponUnresolved
            }
            loading={isSubmitting || isRedirecting}
            onClick={tablet ? undefined : enableAlerts}
            type="submit"
          >
            {tOrder("checkout.placeOrder")}
          </NextButton>
        </BottomBar>
      </FormBox>
    </FormProvider>
  );
};

export default OrderModeOrganizationSlugCheckout;
