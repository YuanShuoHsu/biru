"use client";

import { useTranslations } from "next-intl";

import { useIsGuest } from "@/hooks/useIsGuest";

import { NotificationsActive } from "@mui/icons-material";
import { Button, type ButtonProps } from "@mui/material";

type StoreOpeningSignUpButtonProps = Pick<ButtonProps, "size">;

const StoreOpeningSignUpButton = ({
  size = "small",
}: StoreOpeningSignUpButtonProps) => {
  const isGuest = useIsGuest();

  const tStoreOpening = useTranslations("storeOpening");

  if (!isGuest) return null;

  return (
    <Button
      href="/auth/sign-up"
      size={size}
      startIcon={<NotificationsActive />}
      variant="contained"
    >
      {tStoreOpening("signUp")}
    </Button>
  );
};

export default StoreOpeningSignUpButton;
