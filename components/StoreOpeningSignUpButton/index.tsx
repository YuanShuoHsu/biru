"use client";

import { useTranslations } from "next-intl";

import { NotificationsActive } from "@mui/icons-material";
import { Button, type ButtonProps } from "@mui/material";

import { useAuthStore } from "@/providers/auth-store-provider";
import { useTablet } from "@/providers/tablet-provider";

type StoreOpeningSignUpButtonProps = Pick<ButtonProps, "size">;

const StoreOpeningSignUpButton = ({
  size = "small",
}: StoreOpeningSignUpButtonProps) => {
  const session = useAuthStore((state) => state.session);
  const isTablet = !!useTablet();

  const tStoreOpening = useTranslations("storeOpening");

  if (session || isTablet) return null;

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
