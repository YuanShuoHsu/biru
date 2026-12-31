"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useCallback, useSyncExternalStore } from "react";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { Button, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrderReceiptResponse } from "@/types/orders";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { isOnlinePaymentDue } from "@/utils/orders";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const useIsBefore = (time: number) =>
  useSyncExternalStore(
    useCallback(
      (onChange) => {
        const timer = setTimeout(onChange, time - Date.now());

        return () => clearTimeout(timer);
      },
      [time],
    ),
    () => Date.now() < time,
    () => true,
  );

interface OrderCancellationProps {
  accessToken?: string | null;
  onSettled: (receipt?: OrderReceiptResponse) => unknown;
  order: OrderReceiptResponse;
  organizationSlug: string;
}

const OrderCancellation = ({
  accessToken,
  onSettled,
  order,
  organizationSlug,
}: OrderCancellationProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const { enqueueSnackbar } = useSnackbar();

  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const tOrder = useTranslations("order");

  const { cancellableUntil } = order;
  const isOpen = useIsBefore(
    cancellableUntil ? new Date(cancellableUntil).getTime() : 0,
  );

  if (!cancellableUntil || !isOpen) return null;

  const total = Number(order.total);
  const isUnpaid = isOnlinePaymentDue(order);
  const isSharedPayment = isUnpaid && order.isSharedCart;
  const label = tOrder(
    isSharedPayment
      ? "complete.cancel.sharedCart.label"
      : "complete.cancel.label",
  );

  const handleConfirm = async () => {
    try {
      const receipt = await fetcher<OrderReceiptResponse>(
        `/api/organizations/${organizationSlug}/orders/${order.id}/cancellation${accessToken ? `?${new URLSearchParams({ accessToken })}` : ""}`,
        { method: "POST" },
      );

      if (!receipt.cancellationPending)
        enqueueSnackbar(
          tOrder(
            isSharedPayment
              ? "complete.cancel.sharedCart.success"
              : "complete.cancel.success",
          ),
          { variant: "success" },
        );
      await onSettled(receipt);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      await onSettled();
    }
  };

  const handleClick = () =>
    setDialog({
      cancelText: tOrder("complete.cancel.keep"),
      confirmText: label,
      contentText: isSharedPayment
        ? tOrder("complete.cancel.sharedCart.contentText")
        : isUnpaid
          ? tOrder("complete.cancel.contentText.unpaid")
          : total
            ? tOrder("complete.cancel.contentText.refund", {
                amount: formatMoney(total, order.items[0]?.priceCurrency),
              })
            : tOrder("complete.cancel.contentText.free"),
      onConfirm: handleConfirm,
      open: true,
      title: label,
    });

  return (
    <StyledStack>
      <Button color="error" onClick={handleClick} variant="outlined">
        {label}
      </Button>
      {!isUnpaid && (
        <Typography align="center" color="textSecondary" variant="caption">
          {tOrder("complete.cancel.until", {
            time: format.dateTime(new Date(cancellableUntil), "dateTime", {
              timeZone: STORE_TIMEZONE,
            }),
          })}
        </Typography>
      )}
    </StyledStack>
  );
};

export default OrderCancellation;
