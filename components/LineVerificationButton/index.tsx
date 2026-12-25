"use client";

import { useTranslations } from "next-intl";

import LineVerificationNotice from "@/components/LineVerificationNotice";

import { useLinkSocial } from "@/hooks/useLinkSocial";

import { VerifiedUser } from "@mui/icons-material";
import { Button, type ButtonProps } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

const LineVerificationButton = (props: ButtonProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const { link, loading } = useLinkSocial("line");

  const tAuth = useTranslations("auth");

  const handleClick = () => {
    setDialog({
      confirmText: tAuth("lineVerification.confirm"),
      content: <LineVerificationNotice />,
      onConfirm: link,
      open: true,
      title: tAuth("lineVerification.title"),
    });
  };

  return (
    <Button
      loading={loading}
      loadingPosition="start"
      onClick={handleClick}
      size="small"
      startIcon={<VerifiedUser />}
      {...props}
    />
  );
};

export default LineVerificationButton;
