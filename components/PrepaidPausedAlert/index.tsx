"use client";

import { useFormatter, useTranslations } from "next-intl";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { Alert } from "@mui/material";

interface PrepaidPausedAlertProps {
  pausedUntil: string;
}

const PrepaidPausedAlert = ({ pausedUntil }: PrepaidPausedAlertProps) => {
  const format = useFormatter();

  const tPrepaid = useTranslations("prepaid");

  return (
    <Alert severity="warning">
      {tPrepaid("purchase.paused", {
        date: format.dateTime(new Date(pausedUntil), {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: STORE_TIMEZONE,
        }),
      })}
    </Alert>
  );
};

export default PrepaidPausedAlert;
