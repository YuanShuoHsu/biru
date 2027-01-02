"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useParams, useSearchParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useEffect, useState, useSyncExternalStore } from "react";
import useSWR from "swr";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import EmbeddedPayment from "./EmbeddedPayment";
import PhonePayment from "./PhonePayment";
import Review from "./Review";
import TabletOrderNumber from "./TabletOrderNumber";

import ChoiceLines from "@/components/ChoiceLines";
import { StyledCardContent } from "@/components/FormCard";
import LocationDetails from "@/components/LocationDetails";
import OrderCancellation from "@/components/OrderCancellation";
import OrderStepper from "@/components/OrderStepper";
import ReturnedPayments from "@/components/ReturnedPayments";
import ServiceCallCard from "@/components/ServiceCallCard";

import { ORDER_MODE } from "@/constants/orderMode";
import { INVOICE_STATUS_COLORS } from "@/constants/orders";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useOrderItemChoiceLines } from "@/hooks/useChoiceLines";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useOrderModeLabel } from "@/hooks/useOrderModeLabel";
import { useOrderPath } from "@/hooks/useOrderPath";
import { useOrderReadyAlert } from "@/hooks/useOrderReadyAlert";
import { useSettleLastOrder } from "@/hooks/useSettleLastOrder";
import { useSocketConnection } from "@/hooks/useSocketConnection";

import { useRouter } from "@/i18n/navigation";

import { useCartStore } from "@/providers/cart-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";
import { useTablet, useTabletPaying } from "@/providers/tablet-provider";

import {
  CheckCircleOutlined,
  ContentCopy,
  ErrorOutlined,
  HourglassEmpty,
  MenuBook,
  NotificationsActive,
  Stars,
  Storefront,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { type CSSObject, styled } from "@mui/material/styles";

import type { CheckoutEcpayDto, CheckoutEcpayResponse } from "@/types/ecpay";
import type { OrderReceiptResponse, OrderReviewResponse } from "@/types/orders";
import type { OrganizationResponse } from "@/types/organizations";

import {
  enableAlerts,
  getNotificationPermission,
  getServerNotificationPermission,
  subscribeNotificationPermission,
  subscribePush,
} from "@/utils/alerts";
import { ecpayLanguages, submitEcpayCheckout } from "@/utils/ecpay";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";
import { getOrderProgress, isCashDue as isCashOrderDue } from "@/utils/orders";
import { forgetSharedOrder } from "@/utils/sharedOrder";
import { isTabletOrder } from "@/utils/tablet";

const statusIconStyle: CSSObject = {
  alignSelf: "center",
  fontSize: 56,
};

const StyledCheckCircleOutline = styled(CheckCircleOutlined)(statusIconStyle);

const StyledErrorOutline = styled(ErrorOutlined)(statusIconStyle);

const StyledHourglassEmpty = styled(HourglassEmpty)(statusIconStyle);

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledTextField = styled(TextField)({
  maxWidth: 240,
});

const SummaryRowStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
  justifyContent: "space-between",
}));

const AmountTypography = styled(Typography)({
  flexShrink: 0,
});

const TotalStack = styled(Stack)({
  alignItems: "center",
  justifyContent: "space-between",
});

const InfoRowStack = styled(Stack)(({ theme }) => ({
  justifyContent: "space-between",
  alignItems: "center",
  gap: theme.spacing(2),
}));

const InfoValueStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StyledTypography = styled(Typography)({
  wordBreak: "break-all",
});

const PointsBox = styled(Box)({
  display: "flex",
  justifyContent: "flex-end",
});

const STATUS_ICON = {
  cancelling: StyledHourglassEmpty,
  error: StyledErrorOutline,
  notFound: StyledErrorOutline,
  pending: StyledHourglassEmpty,
  success: StyledCheckCircleOutline,
} as const;

const POLL_INTERVAL_MS = 15_000;

const UNREADY_ORDER_STATUSES: OrderReceiptResponse["orderStatus"][] = [
  "OrderPaymentDue",
  "OrderProcessing",
];

const InfoRow = ({
  action,
  label,
  value,
}: {
  action?: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) => (
  <InfoRowStack direction="row">
    <Typography color="textSecondary" variant="body2">
      {label}
    </Typography>
    <InfoValueStack direction="row">
      {typeof value === "string" ? (
        <StyledTypography variant="body2">{value}</StyledTypography>
      ) : (
        value
      )}
      {action}
    </InfoValueStack>
  </InfoRowStack>
);

const subscribeNothing = () => () => {};

interface OrderModeOrganizationSlugCompleteProps {
  order: OrderReceiptResponse | null;
  organization: OrganizationResponse;
  review: OrderReviewResponse | null | undefined;
}

const OrderModeOrganizationSlugComplete = ({
  order: initialOrder,
  organization,
  review,
}: OrderModeOrganizationSlugCompleteProps) => {
  const [isPaying, setIsPaying] = useState(false);

  const { clearLastOrder, isCartEmpty, lastOrderId, renewCheckoutKey } =
    useCartStore((state) => state);
  const { setDialog } = useDialogStore((state) => state);

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const getOrderItemChoiceLines = useOrderItemChoiceLines();
  const getOrderModeLabel = useOrderModeLabel();

  const { enqueueSnackbar } = useSnackbar();

  const { mode } = useParams<{ mode: string }>();
  const organizationSlug = organization.slug;

  const orderPath = useOrderPath();
  const router = useRouter();

  const tablet = useTablet();

  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId");
  const accessToken = searchParams.get("accessToken");
  const menuSearchParams = new URLSearchParams(searchParams);
  menuSearchParams.delete("orderId");
  menuSearchParams.delete("accessToken");
  menuSearchParams.delete("pay");
  const menuQuery = menuSearchParams.size ? `?${menuSearchParams}` : "";
  const menuPath = mode
    ? `${orderPath}${menuQuery}`
    : `/order/${ORDER_MODE.Pickup}`;

  const [paymentAttemptId, setPaymentAttemptId] = useState(
    searchParams.has("pay") ? "checkout" : null,
  );

  // 重新整理不再自動取得新的付款代碼，每張訂單能建立的付款次數有限
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("pay")) return;

    url.searchParams.delete("pay");
    window.history.replaceState(null, "", url);
  }, []);

  const { isConnected } = useSocketConnection(menuSocket);

  const { data: order = initialOrder, mutate } =
    useSWR<OrderReceiptResponse | null>(
      orderId
        ? `/api/organizations/${organizationSlug}/orders/${orderId}${accessToken ? `?${new URLSearchParams({ accessToken })}` : ""}`
        : null,
      {
        fallbackData: initialOrder,
        revalidateOnMount: false,
        refreshInterval: isConnected ? 0 : POLL_INTERVAL_MS,
      },
    );

  useEffect(() => {
    if (!isConnected || !orderId) return;

    const handleOrderUpdated = () => {
      mutate();
    };

    const stopJoining = joinMenuRoom(
      "joinOrder",
      { accessToken, orderId },
      { onError: handleOrderUpdated, onJoined: handleOrderUpdated },
    );

    menuSocket.on("orderStatusUpdated", handleOrderUpdated);
    menuSocket.on("orderUpdated", handleOrderUpdated);

    return () => {
      stopJoining();
      menuSocket.off("orderStatusUpdated", handleOrderUpdated);
      menuSocket.off("orderUpdated", handleOrderUpdated);
      menuSocket.emit("leaveOrder", { accessToken, orderId });
    };
  }, [accessToken, isConnected, mutate, orderId]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;

      setIsPaying(false);
      setPaymentAttemptId(null);
      mutate();
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => window.removeEventListener("pageshow", handlePageShow);
  }, [mutate]);

  useOrderReadyAlert(
    order && !tablet
      ? {
          orderId: order.id,
          orderNumber: order.orderNumber,
          orderStatus: order.orderStatus,
        }
      : null,
  );

  const format = useFormatter();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");
  const tPrepaid = useTranslations("prepaid");
  const tTablet = useTranslations("tablet");

  const status: keyof typeof STATUS_ICON = order
    ? getOrderProgress(order)
    : "notFound";
  const isCashDue = !!order && isCashOrderDue(order);
  const isPaymentDue = status === "pending" && !isCashDue;
  const isSuccess = status === "success";
  const isPlaced = isCashDue || isSuccess;
  const isPaid = !!order && order.orderStatus !== "OrderPaymentDue";
  const orderNo = order ? order.confirmationNumber || order.orderNumber : "";
  const currency = order?.items[0]?.priceCurrency;
  const discount = Number(order?.discount || 0);
  const refundedAmount = Number(order?.refundedAmount || 0);
  const totalAmount = Number(order?.total || 0);
  const isFree = totalAmount === 0;

  const invoice = order?.invoice;
  const isPrepaidPurchase = !!order?.prepaidPlanId;
  const showPickupInfo = mode === ORDER_MODE.Pickup && !isPrepaidPurchase;

  const handleRetryPayment = async () => {
    if (!order) return;

    if (order.paymentIntegration === "embedded") {
      setPaymentAttemptId(crypto.randomUUID());

      return;
    }

    setIsPaying(true);

    try {
      const completeUrl = window.location.href;

      submitEcpayCheckout(
        await fetcher<CheckoutEcpayResponse>("/api/ecpay", {
          body: JSON.stringify({
            accessToken: accessToken || undefined,
            returnUrl: completeUrl,
            Language: ecpayLanguages[locale],
            orderId: order.id,
            TradeDesc: tOrder("checkout.tradeDesc"),
          } satisfies CheckoutEcpayDto),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        }),
      );
    } catch (error) {
      const isAlreadyPaid =
        (error as FetchError).info?.code === "orderAlreadyPaid";

      enqueueSnackbar(getErrorMessage(error), {
        variant: isAlreadyPaid ? "info" : "error",
      });
      if (isAlreadyPaid) await mutate();
      setIsPaying(false);
    }
  };

  const StatusIcon = STATUS_ICON[status];
  const isEmbeddedPaymentOpen =
    status === "pending" &&
    order?.paymentIntegration === "embedded" &&
    !!paymentAttemptId;
  const isPhonePayment =
    !!tablet && status === "pending" && order?.paymentIntegration === "aio";
  useTabletPaying(isEmbeddedPaymentOpen || isPhonePayment);

  // 預約的單還沒到開始製作的時間
  const isScheduled =
    order?.orderStatus === "OrderProcessing" &&
    !!order.fireAt &&
    !order.firedAt;

  const statusText = isCashDue
    ? order.cashCollector === "staff"
      ? order.mode === "driveThru"
        ? "windowCashDue"
        : "staffCashDue"
      : "cashDue"
    : order?.orderStatus === "OrderReturned"
      ? "refunded"
      : status === "error" && order?.returnedPayments.length
        ? "returned"
        : order?.orderStatus === "OrderCancelled"
          ? "cancelled"
          : status === "success" && isFree
            ? isScheduled
              ? "freeScheduled"
              : "freeSuccess"
            : status === "success" && isScheduled
              ? "scheduled"
              : status;

  const canChangePayment =
    isPaymentDue &&
    !isPrepaidPurchase &&
    !order?.isSharedCart &&
    order?.id === lastOrderId;

  useSettleLastOrder(order);

  const isSettled = !!order && getOrderProgress(order) !== "pending";
  useEffect(() => {
    if (isSettled && orderId) forgetSharedOrder(organizationSlug, orderId);
  }, [isSettled, orderId, organizationSlug]);

  const handleChangePayment = () => {
    if (!order) return;

    setDialog({
      cancelText: tOrder("complete.cancel.keep"),
      confirmText: tOrder("complete.pending.changePayment.label"),
      contentText: tOrder("complete.pending.changePayment.contentText"),
      onConfirm: async () => {
        try {
          const receipt = await fetcher<OrderReceiptResponse>(
            `/api/organizations/${organizationSlug}/orders/${order.id}/cancellation?${new URLSearchParams({ ...(accessToken && { accessToken }), unpaidOnly: "true" })}`,
            { method: "POST" },
          );
          if (receipt.orderStatus !== "OrderCancelled") {
            await mutate(receipt, { revalidate: false });

            return;
          }

          renewCheckoutKey();
          clearLastOrder();
          router.push(`${orderPath}/checkout${menuQuery}`);
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          await mutate();
        }
      },
      open: true,
      title: tOrder("complete.pending.changePayment.label"),
    });
  };

  const notificationPermission = useSyncExternalStore(
    subscribeNotificationPermission,
    getNotificationPermission,
    getServerNotificationPermission,
  );
  const pushOrderId =
    !tablet &&
    order &&
    !isPrepaidPurchase &&
    UNREADY_ORDER_STATUSES.includes(order.orderStatus)
      ? order.id
      : null;

  useEffect(() => {
    if (!pushOrderId || notificationPermission !== "granted") return;

    subscribePush({
      accessToken: accessToken ?? undefined,
      orderId: pushOrderId,
    });
  }, [accessToken, notificationPermission, pushOrderId]);

  const isCurrentTabletOrder = useSyncExternalStore(
    subscribeNothing,
    () => isTabletOrder(orderId),
    () => false,
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(orderNo);

      enqueueSnackbar(tOrder("complete.copied"), { variant: "success" });
    } catch {
      enqueueSnackbar(tOrder("complete.copyFailed"), { variant: "error" });
    }
  };

  const handleCopyInvoiceNumber = async () => {
    try {
      await navigator.clipboard.writeText(invoice?.invoiceNumber || "");

      enqueueSnackbar(tOrder("complete.invoice.copied"), {
        variant: "success",
      });
    } catch {
      enqueueSnackbar(tOrder("complete.copyFailed"), { variant: "error" });
    }
  };

  const statusCard = (
    <Card data-checkout={isPaymentDue ? "" : undefined} variant="outlined">
      <StyledCardContent>
        <StatusIcon
          color={
            status === "error" || status === "success" ? status : "warning"
          }
        />
        <Stack>
          <BoldTypography align="center" gutterBottom variant="h5">
            {isPrepaidPurchase && isSuccess
              ? tPrepaid("complete.title")
              : tOrder(`complete.${statusText}.title`, {
                  amount: formatMoney(totalAmount, currency),
                })}
          </BoldTypography>
          <Typography align="center" color="textSecondary" variant="body2">
            {isPrepaidPurchase && isSuccess
              ? tPrepaid("complete.subtitle")
              : tOrder(`complete.${statusText}.subtitle`, {
                  time: order?.paymentDeadline
                    ? format.dateTime(
                        new Date(order.paymentDeadline),
                        "dateTime",
                        { timeZone: STORE_TIMEZONE },
                      )
                    : "",
                })}
          </Typography>
        </Stack>
        {isPaymentDue &&
          order &&
          (isEmbeddedPaymentOpen ? (
            <EmbeddedPayment
              accessToken={accessToken}
              attemptId={paymentAttemptId}
              key={paymentAttemptId}
              onClose={() => setPaymentAttemptId(null)}
              onOrderChange={() => mutate()}
              orderId={order.id}
              paymentMethod={order.paymentMethod}
            />
          ) : isPhonePayment ? (
            <PhonePayment accessToken={accessToken} orderId={order.id} />
          ) : (
            <Button
              loading={isPaying}
              onClick={handleRetryPayment}
              variant="contained"
            >
              {tOrder("complete.pending.retry")}
            </Button>
          ))}
        {canChangePayment && !isCartEmpty && !tablet && (
          <Button onClick={handleChangePayment} variant="outlined">
            {tOrder("complete.pending.changePayment.label")}
          </Button>
        )}
        {isPrepaidPurchase && isSuccess && (
          <Button href="/vouchers" variant="contained">
            {tAuth("vouchers.label")}
          </Button>
        )}
        {!!order?.returnedPayments.length && (
          <ReturnedPayments
            currency={currency}
            payments={order.returnedPayments}
          />
        )}
      </StyledCardContent>
    </Card>
  );

  const stepper = (
    <OrderStepper
      isPaymentDue={isPaymentDue}
      prepaidPlanId={order?.prepaidPlanId}
    />
  );

  if (tablet) {
    if (!isCurrentTabletOrder)
      return (
        <>
          {stepper}
          <Button fullWidth onClick={tablet.restart} variant="contained">
            {tTablet("complete.home")}
          </Button>
        </>
      );

    return (
      <>
        {stepper}
        {order && isPlaced ? <TabletOrderNumber order={order} /> : statusCard}
        {(isPlaced || status !== "pending") && (
          <Button
            fullWidth
            onClick={tablet.restart}
            size="large"
            variant="contained"
          >
            {tTablet(isPlaced ? "complete.done" : "complete.home")}
          </Button>
        )}
      </>
    );
  }

  return (
    <>
      {stepper}
      {statusCard}
      {order?.mode === "dineIn" && !isPrepaidPurchase && (
        <ServiceCallCard organizationSlug={organization.slug} />
      )}
      {order && (isPlaced || isPaymentDue) && (
        <>
          {isPlaced && !isPrepaidPurchase && (
            <Card variant="outlined">
              <StyledCardContent>
                <Stack>
                  <Typography
                    align="center"
                    color="textSecondary"
                    variant="caption"
                  >
                    {tOrder("complete.pickupNumber")}
                  </Typography>
                  <BoldTypography align="center" color="primary" variant="h2">
                    {order.orderNumber}
                  </BoldTypography>
                </Stack>
                {isCashDue && (
                  <Stack>
                    <Typography
                      align="center"
                      color="textSecondary"
                      variant="caption"
                    >
                      {tOrder("complete.cashDue.amount")}
                    </Typography>
                    <BoldTypography align="center" variant="h4">
                      {formatMoney(totalAmount, currency)}
                    </BoldTypography>
                  </Stack>
                )}
                {order.customerProvidedCup &&
                  UNREADY_ORDER_STATUSES.includes(order.orderStatus) && (
                    <Alert severity="info">{tOrder("ownCupNotice")}</Alert>
                  )}
                <Button
                  onClick={() =>
                    router.push(
                      `/order-board/${organizationSlug}?${new URLSearchParams({
                        orderId: order.id,
                      })}`,
                    )
                  }
                  startIcon={<Storefront />}
                  variant="outlined"
                >
                  {tOrder("board.link")}
                </Button>
                {pushOrderId && notificationPermission === "default" && (
                  <Button
                    onClick={enableAlerts}
                    startIcon={<NotificationsActive />}
                    variant="outlined"
                  >
                    {tOrder("ready.enable")}
                  </Button>
                )}
              </StyledCardContent>
            </Card>
          )}
          {showPickupInfo && (
            <Card variant="outlined">
              <StyledCardContent>
                <BoldTypography color="textSecondary" variant="subtitle2">
                  {tOrder("complete.pickupLocation")}
                </BoldTypography>
                <StyledTextField
                  label={tOrder("organizationSlug.label")}
                  size="small"
                  slotProps={{
                    input: { readOnly: true },
                    inputLabel: { shrink: true },
                  }}
                  value={organization.name}
                />
                <LocationDetails organization={organization} showMap={false} />
              </StyledCardContent>
            </Card>
          )}
          <Card variant="outlined">
            <StyledCardContent>
              <BoldTypography color="textSecondary" variant="subtitle2">
                {tOrder("complete.summary.title")}
              </BoldTypography>
              {order.items.map((item) => (
                <SummaryRowStack direction="row" key={item.id}>
                  <Stack>
                    <Typography variant="body2">
                      {item.menuItemName} {tCommon("multiply")}{" "}
                      {item.orderQuantity}
                    </Typography>
                    <Typography color="textSecondary" variant="caption">
                      <ChoiceLines lines={getOrderItemChoiceLines(item)} />
                    </Typography>
                    {item.prepaidUnitPrice && (
                      <Typography color="textSecondary" variant="caption">
                        {tOrder("prepaidUsed", { count: item.orderQuantity })}
                      </Typography>
                    )}
                    {item.staffBenefit && item.staffBenefitUnitPrice && (
                      <Typography color="textSecondary" variant="caption">
                        {tOrder(`staffBenefitUsed.${item.staffBenefit}`, {
                          amount: formatMoney(
                            Number(item.staffBenefitUnitPrice) *
                              item.orderQuantity,
                            currency,
                          ),
                        })}
                      </Typography>
                    )}
                  </Stack>
                  <AmountTypography variant="body2">
                    {formatMoney(
                      Number(item.unitPrice) * item.orderQuantity,
                      currency,
                    )}
                  </AmountTypography>
                </SummaryRowStack>
              ))}
              {discount > 0 && (
                <SummaryRowStack direction="row">
                  <Typography variant="body2">
                    {tOrder("complete.summary.discount")}
                    {order.discountCode
                      ? `${tCommon("parenthesisOpen")}${order.discountCode}${tCommon("parenthesisClose")}`
                      : ""}
                  </Typography>
                  <AmountTypography color="primary" variant="body2">
                    -{formatMoney(discount, currency)}
                  </AmountTypography>
                </SummaryRowStack>
              )}
              <Divider />
              <TotalStack direction="row">
                <BoldTypography variant="subtitle1">
                  {tOrder("complete.summary.total")}
                </BoldTypography>
                <BoldTypography color="primary" variant="h6">
                  {formatMoney(totalAmount, currency)}
                </BoldTypography>
              </TotalStack>
              {refundedAmount > 0 && (
                <SummaryRowStack direction="row">
                  <Typography variant="body2">
                    {tOrder("complete.summary.refunded")}
                  </Typography>
                  <AmountTypography color="primary" variant="body2">
                    -{formatMoney(refundedAmount, currency)}
                  </AmountTypography>
                </SummaryRowStack>
              )}
              {!!order.expectedPoints && (
                <PointsBox>
                  <Chip
                    color={isPaid ? "success" : "primary"}
                    icon={<Stars />}
                    label={tOrder(
                      isPaid
                        ? "complete.summary.earnedPoints"
                        : "complete.summary.expectedPoints",
                      { points: order.expectedPoints },
                    )}
                    size="small"
                    variant="outlined"
                  />
                </PointsBox>
              )}
            </StyledCardContent>
          </Card>
          {order.orderStatus === "OrderDelivered" && !isPrepaidPurchase && (
            <Review
              accessToken={accessToken}
              googleReviewUrl={organization.googleReviewUrl}
              initialReview={review}
              order={order}
              organizationSlug={organizationSlug}
            />
          )}
          <Card variant="outlined">
            <StyledCardContent>
              <BoldTypography color="textSecondary" variant="subtitle2">
                {tOrder("complete.transaction.title")}
              </BoldTypography>
              {!isFree && (
                <InfoRow
                  label={tOrder("complete.transaction.status")}
                  value={
                    <Chip
                      color={isPaid ? "success" : "warning"}
                      label={tOrder(
                        isPaid
                          ? "complete.transaction.paid"
                          : "complete.transaction.unpaid",
                      )}
                      size="small"
                      variant="outlined"
                    />
                  }
                />
              )}
              <InfoRow
                action={
                  <IconButton
                    aria-label={tOrder("complete.transaction.orderNo")}
                    onClick={handleCopy}
                    size="small"
                  >
                    <ContentCopy fontSize="inherit" />
                  </IconButton>
                }
                label={tOrder("complete.transaction.orderNo")}
                value={orderNo}
              />
              {!isPrepaidPurchase && (
                <InfoRow
                  label={tOrder("complete.transaction.mode")}
                  value={getOrderModeLabel(order.mode, order.tableNumber)}
                />
              )}
              {order.pickupTime && (
                <InfoRow
                  label={tOrder("complete.transaction.pickupTime")}
                  value={format.dateTime(
                    new Date(order.pickupTime),
                    "dateTime",
                    { timeZone: STORE_TIMEZONE },
                  )}
                />
              )}
              {isScheduled && order.fireAt && (
                <InfoRow
                  label={tOrder("complete.transaction.firing")}
                  value={tOrder("complete.transaction.scheduledFireAt", {
                    time: format.dateTime(new Date(order.fireAt), "time", {
                      timeZone: STORE_TIMEZONE,
                    }),
                  })}
                />
              )}
              {order.tradeNo && (
                <InfoRow
                  label={tOrder("complete.transaction.tradeNo")}
                  value={order.tradeNo}
                />
              )}
              {!isFree && (
                <InfoRow
                  label={tOrder("complete.transaction.paymentMethod")}
                  value={`${tOrder(`checkout.payment.${order.paymentMethod}`)}${order.paymentMethodId ? ` •••• ${order.paymentMethodId}` : ""}`}
                />
              )}
              {!isFree && order.paymentDate && (
                <InfoRow
                  label={tOrder("complete.transaction.paymentDate")}
                  value={format.dateTime(new Date(order.paymentDate), "short", {
                    timeZone: STORE_TIMEZONE,
                  })}
                />
              )}
              <InfoRow
                label={tOrder(
                  isCashDue
                    ? "complete.cashDue.amount"
                    : "complete.transaction.amount",
                )}
                value={formatMoney(totalAmount, currency)}
              />
              <OrderCancellation
                accessToken={accessToken}
                onSettled={(receipt) =>
                  receipt ? mutate(receipt, { revalidate: false }) : mutate()
                }
                order={order}
                organizationSlug={organizationSlug}
              />
            </StyledCardContent>
          </Card>
          {invoice && (
            <Card variant="outlined">
              <StyledCardContent>
                <BoldTypography color="textSecondary" variant="subtitle2">
                  {tOrder("complete.invoice.title")}
                </BoldTypography>
                <InfoRow
                  label={tOrder("complete.invoice.status.label")}
                  value={
                    <Chip
                      color={INVOICE_STATUS_COLORS[invoice.status]}
                      label={tOrder(
                        `complete.invoice.status.${invoice.status}`,
                      )}
                      size="small"
                      variant="outlined"
                    />
                  }
                />
                {invoice.invoiceNumber && (
                  <InfoRow
                    action={
                      <IconButton
                        aria-label={tOrder("complete.invoice.invoiceNumber")}
                        onClick={handleCopyInvoiceNumber}
                        size="small"
                      >
                        <ContentCopy fontSize="inherit" />
                      </IconButton>
                    }
                    label={tOrder("complete.invoice.invoiceNumber")}
                    value={invoice.invoiceNumber}
                  />
                )}
                {invoice.invoiceDate && (
                  <InfoRow
                    label={tOrder("complete.invoice.invoiceDate")}
                    value={format.dateTime(
                      new Date(invoice.invoiceDate),
                      "short",
                      { timeZone: STORE_TIMEZONE },
                    )}
                  />
                )}
                <InfoRow
                  label={tOrder("checkout.invoice.title")}
                  value={tOrder(`checkout.invoice.${invoice.type}`)}
                />
                {invoice.type === "personal" && (
                  <InfoRow
                    label={tOrder("checkout.invoice.carrierType.label")}
                    value={tOrder(
                      `checkout.invoice.${invoice.carrierType || "none"}`,
                    )}
                  />
                )}
                {invoice.carrierNum && (
                  <InfoRow
                    label={tOrder("checkout.invoice.carrierNum")}
                    value={invoice.carrierNum}
                  />
                )}
                {invoice.customerIdentifier && (
                  <InfoRow
                    label={tOrder("checkout.invoice.customerIdentifier")}
                    value={invoice.customerIdentifier}
                  />
                )}
                {invoice.customerName && (
                  <InfoRow
                    label={tOrder("checkout.invoice.customerName")}
                    value={invoice.customerName}
                  />
                )}
                {invoice.donateCode && (
                  <InfoRow
                    label={tOrder("checkout.invoice.donateCode.label")}
                    value={invoice.donateCode}
                  />
                )}
              </StyledCardContent>
            </Card>
          )}
        </>
      )}
      <Button
        fullWidth
        onClick={() => router.push(menuPath)}
        startIcon={<MenuBook />}
        variant="contained"
      >
        {tOrder(isSuccess ? "complete.backToMenu" : "cart.back")}
      </Button>
    </>
  );
};

export default OrderModeOrganizationSlugComplete;
