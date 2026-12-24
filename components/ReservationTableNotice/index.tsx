"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useEffectEvent, useState } from "react";

import { useReservationFormats } from "@/hooks/useReservationFormats";

import { Alert, DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Organization } from "@/types/organizations";
import type { ReservationTableStatusResponse } from "@/types/reservations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface ReservationTableNoticeProps {
  organizationSlug: Organization["slug"];
  promptCheckIn?: boolean;
}

const ReservationTableNotice = ({
  organizationSlug,
  promptCheckIn = false,
}: ReservationTableNoticeProps) => {
  const [nextStartAt, setNextStartAt] =
    useState<ReservationTableStatusResponse["nextStartAt"]>(null);

  const { setDialog } = useDialogStore((state) => state);

  const tReservations = useTranslations("reservations");

  const { formatTime } = useReservationFormats();

  const tableUrl = `/api/organizations/${organizationSlug}/reservations/table`;

  const handleCheckIn = async () => {
    try {
      await fetcher(`${tableUrl}/check-in`, { method: "POST" });

      enqueueSnackbar(tReservations("table.checkIn.success"), {
        variant: "success",
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  };

  const onLoaded = useEffectEvent(
    ({ checkIn, nextStartAt }: ReservationTableStatusResponse) => {
      setNextStartAt(nextStartAt);
      if (!checkIn || !promptCheckIn) return;

      setDialog({
        cancelText: tReservations("table.checkIn.decline"),
        confirmText: tReservations("table.checkIn.submit"),
        content: (
          <DialogContentText>
            {tReservations.rich("table.checkIn.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              count: checkIn.partySize,
              name: checkIn.maskedName ?? tReservations("table.checkIn.guest"),
              time: formatTime(checkIn.startAt),
            })}
          </DialogContentText>
        ),
        onConfirm: handleCheckIn,
        open: true,
        title: tReservations("table.checkIn.title"),
      });
    },
  );

  useEffect(() => {
    let ignored = false;

    // 查不到訂位不影響點餐，不用提示錯誤
    fetcher<ReservationTableStatusResponse>(tableUrl)
      .then((status) => {
        if (!ignored) onLoaded(status);
      })
      .catch(() => {});

    return () => {
      ignored = true;
    };
  }, [tableUrl]);

  if (!nextStartAt) return null;

  return (
    <Alert severity="info">
      {tReservations("table.next", { time: formatTime(nextStartAt) })}
    </Alert>
  );
};

export default ReservationTableNotice;
