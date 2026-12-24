"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useEffectEvent } from "react";
import useSWR from "swr";

import { CHECK_IN_OPENS_MS } from "@/constants/reservations";

import { useReservationFormats } from "@/hooks/useReservationFormats";

import { Alert, DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Organization } from "@/types/organizations";
import type { ReservationTableStatusResponse } from "@/types/reservations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const MIN_REFRESH_MS = 60_000;

type TableCheckIn = NonNullable<ReservationTableStatusResponse["checkIn"]>;

interface ReservationTableNoticeProps {
  organizationSlug: Organization["slug"];
}

const ReservationTableNotice = ({
  organizationSlug,
}: ReservationTableNoticeProps) => {
  const { open, setDialog } = useDialogStore((state) => state);

  const tReservations = useTranslations("reservations");

  const { formatTime } = useReservationFormats();

  const tableUrl = `/api/organizations/${organizationSlug}/reservations/table`;

  // 早到的客人點餐時，等下一筆訂位開放入座再查一次；查不到訂位不影響點餐，不提示錯誤
  const { data: { checkIn, nextStartAt } = {}, mutate } =
    useSWR<ReservationTableStatusResponse>(tableUrl, {
      refreshInterval: (latest) =>
        latest?.nextStartAt
          ? Math.max(
              Date.parse(latest.nextStartAt) - CHECK_IN_OPENS_MS - Date.now(),
              MIN_REFRESH_MS,
            )
          : 0,
      shouldRetryOnError: false,
    });

  const handleCheckIn = async () => {
    try {
      await fetcher(`${tableUrl}/check-in`, { method: "POST" });
      await mutate((current) => current && { ...current, checkIn: null }, {
        revalidate: false,
      });

      enqueueSnackbar(tReservations("table.checkIn.success"), {
        variant: "success",
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  };

  const promptCheckIn = useEffectEvent(
    ({ maskedName, partySize, startAt }: TableCheckIn) => {
      const declinedKey = `reservationCheckInDeclined:${organizationSlug}:${startAt}`;
      try {
        if (sessionStorage.getItem(declinedKey) !== null) return;
      } catch {}

      setDialog({
        cancelText: tReservations("table.checkIn.decline"),
        confirmText: tReservations("table.checkIn.submit"),
        content: (
          <DialogContentText>
            {tReservations.rich("table.checkIn.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              count: partySize,
              name: maskedName ?? tReservations("table.checkIn.guest"),
              time: formatTime(startAt),
            })}
          </DialogContentText>
        ),
        onCancel: async () => {
          try {
            sessionStorage.setItem(declinedKey, "true");
          } catch {}
        },
        onConfirm: handleCheckIn,
        open: true,
        title: tReservations("table.checkIn.title"),
      });
    },
  );

  // 正在選餐點時不蓋掉開著的視窗，關掉後再問
  useEffect(() => {
    if (checkIn && !open) promptCheckIn(checkIn);
  }, [checkIn, open]);

  if (!nextStartAt) return null;

  return (
    <Alert severity="info">
      {tReservations("table.next", { time: formatTime(nextStartAt) })}
    </Alert>
  );
};

export default ReservationTableNotice;
