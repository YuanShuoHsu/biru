"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";

import { ContentCopy } from "@mui/icons-material";
import { Button } from "@mui/material";

interface CopyButtonProps {
  copiedMessage: string;
  label: string;
  text: string;
}

const CopyButton = ({ copiedMessage, label, text }: CopyButtonProps) => {
  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);

      enqueueSnackbar(copiedMessage, { variant: "success" });
    } catch {
      enqueueSnackbar(tAuth("settings.twoFactor.copyFailed"), {
        variant: "error",
      });
    }
  };

  return (
    <Button
      onClick={handleCopy}
      size="small"
      startIcon={<ContentCopy />}
      variant="outlined"
    >
      {label}
    </Button>
  );
};

export default CopyButton;
