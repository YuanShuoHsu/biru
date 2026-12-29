"use client";

import { useFormatter, useTranslations } from "next-intl";
import useSWR from "swr";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useOrderPath } from "@/hooks/useOrderPath";
import { useSettleLastOrder } from "@/hooks/useSettleLastOrder";

import { Alert, AlertTitle, Button } from "@mui/material";

import { useCartStore } from "@/providers/cart-store-provider";
import { useTablet } from "@/providers/tablet-provider";

import type { OrderReceiptResponse } from "@/types/orders";

import { isOnlinePaymentDue } from "@/utils/orders";

interface UnpaidOrderAlertProps {
  organizationSlug: string;
}

const UnpaidOrderAlert = ({ organizationSlug }: UnpaidOrderAlertProps) => {
  const { lastOrderId, lastOrderPath } = useCartStore((state) => state);

  const orderPath = useOrderPath();
  const tablet = useTablet();

  const completePath =
    !tablet && lastOrderPath?.startsWith(`${orderPath}/complete?`)
      ? lastOrderPath
      : null;
  const accessToken = new URLSearchParams(completePath?.split("?")[1]).get(
    "accessToken",
  );

  const { data: order = null } = useSWR<OrderReceiptResponse>(
    completePath
      ? `/api/organizations/${organizationSlug}/orders/${lastOrderId}${accessToken ? `?${new URLSearchParams({ accessToken })}` : ""}`
      : null,
    { onError: () => {}, shouldRetryOnError: false },
  );

  useSettleLastOrder(order);

  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const tOrder = useTranslations("order");

  if (
    !completePath ||
    !order ||
    order.cancellationPending ||
    !isOnlinePaymentDue(order) ||
    !order.paymentDeadline
  )
    return null;

  return (
    <Alert
      action={
        <Button color="inherit" href={completePath} size="small">
          {tOrder("complete.pending.retry")}
        </Button>
      }
      severity="warning"
    >
      <AlertTitle>{tOrder("unpaidOrder.title")}</AlertTitle>
      {tOrder("unpaidOrder.description", {
        amount: formatMoney(Number(order.total), order.items[0]?.priceCurrency),
        time: format.dateTime(new Date(order.paymentDeadline), "time", {
          timeZone: STORE_TIMEZONE,
        }),
      })}
    </Alert>
  );
};

export default UnpaidOrderAlert;
