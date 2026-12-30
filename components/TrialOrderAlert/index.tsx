"use client";

import { useTranslations } from "next-intl";

import { Alert, AlertTitle } from "@mui/material";

const TrialOrderAlert = () => {
  const tStoreOpening = useTranslations("storeOpening");

  return (
    <Alert severity="warning">
      <AlertTitle>{tStoreOpening("trial.title")}</AlertTitle>
      {tStoreOpening("trial.description")}
    </Alert>
  );
};

export default TrialOrderAlert;
