"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useEffectEvent, useRef } from "react";
import useSWR from "swr";

import { CHECK_IN_OPENS_MS } from "@/constants/reservations";

import { useReservationFormats } from "@/hooks/useReservationFormats";

import { Alert, Button, DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { defaultInitState } from "@/stores/dialog-store";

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
        latest?.checkIn
          ? MIN_REFRESH_MS
          : latest?.nextStartAt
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

      await mutate();
    }
  };

  const getDeclinedKey = ({ startAt }: TableCheckIn) =>
    `reservationCheckInDeclined:${organizationSlug}:${startAt}`;

  const openCheckInDialog = (tableCheckIn: TableCheckIn) => {
    const { maskedName, partySize, startAt } = tableCheckIn;

    // 上一個視窗還在關閉時就會打開，留下的 formId 會讓確認按鈕失效
    setDialog({
      ...defaultInitState,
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
          sessionStorage.setItem(getDeclinedKey(tableCheckIn), "true");
        } catch {}
      },
      onConfirm: handleCheckIn,
      open: true,
      title: tReservations("table.checkIn.title"),
    });
  };

  const promptedStartAtRef = useRef<string>(undefined);

  const promptCheckIn = useEffectEvent((tableCheckIn: TableCheckIn) => {
    if (promptedStartAtRef.current === tableCheckIn.startAt) return;
    promptedStartAtRef.current = tableCheckIn.startAt;

    try {
      if (sessionStorage.getItem(getDeclinedKey(tableCheckIn)) !== null) return;
    } catch {}

    openCheckInDialog(tableCheckIn);
  });

  // 正在選餐點時不蓋掉開著的視窗，關掉後再問
  useEffect(() => {
    if (checkIn && !open) promptCheckIn(checkIn);
  }, [checkIn, open]);

  return (
    <>
      {checkIn && (
        <Alert
          action={
            <Button
              color="inherit"
              onClick={() => openCheckInDialog(checkIn)}
              size="small"
            >
              {tReservations("table.checkIn.submit")}
            </Button>
          }
          severity="info"
        >
          {tReservations("table.checkIn.reopen", {
            time: formatTime(checkIn.startAt),
          })}
        </Alert>
      )}
      {nextStartAt && (
        <Alert severity="info">
          {tReservations("table.next", { time: formatTime(nextStartAt) })}
        </Alert>
      )}
    </>
  );
};

export default ReservationTableNotice;
