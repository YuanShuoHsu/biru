"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Alert, AlertTitle, Typography } from "@mui/material";

const secondsUntil = (deadline: number) =>
  Math.max(0, Math.ceil((deadline - Date.now()) / 1_000));

interface SubmissionBusyAlertProps {
  deadline: number;
}

const SubmissionBusyAlert = ({ deadline }: SubmissionBusyAlertProps) => {
  const [seconds, setSeconds] = useState(() => secondsUntil(deadline));

  useEffect(() => {
    const timer = setInterval(() => setSeconds(secondsUntil(deadline)), 1_000);

    return () => clearInterval(timer);
  }, [deadline]);

  const tOrder = useTranslations("order");

  return (
    <Alert role="group" severity="info">
      <AlertTitle role="status">{tOrder("checkout.busy.title")}</AlertTitle>
      {tOrder("checkout.busy.description")}
      <Typography role="timer" variant="body2">
        {tOrder("checkout.busy.remaining", { seconds })}
      </Typography>
    </Alert>
  );
};

export default SubmissionBusyAlert;
