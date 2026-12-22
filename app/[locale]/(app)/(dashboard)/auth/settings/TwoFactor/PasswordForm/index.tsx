"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { type PasswordForm, usePasswordFormSchema } from "../definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { Visibility, VisibilityOff } from "@mui/icons-material";
import {
  DialogContentText,
  IconButton,
  InputAdornment,
  TextField,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { getErrorMessage } from "@/utils/errors";
import {
  handleMouseDownPassword,
  handleMouseUpPassword,
} from "@/utils/password";

export const twoFactorPasswordFormId = "two-factor-password-form";

interface TwoFactorPasswordFormProps {
  description: string;
  onPasswordSubmit: (password: string) => Promise<void>;
}

const TwoFactorPasswordForm = ({
  description,
  onPasswordSubmit,
}: TwoFactorPasswordFormProps) => {
  const [showPassword, setShowPassword] = useState(false);

  const { setDialog } = useDialogStore((state) => state);

  const passwordFormSchema = usePasswordFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<PasswordForm>({
    defaultValues: { password: "" },
    resolver: zodResolver(passwordFormSchema),
  });

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");

  const onSubmit = handleSubmit(async ({ password }: PasswordForm) => {
    setDialog({ confirmLoading: true });

    try {
      await onPasswordSubmit(password);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    setDialog({ confirmLoading: false });
  });

  return (
    <FormBox id={twoFactorPasswordFormId} onSubmit={onSubmit}>
      <DialogContentText>{description}</DialogContentText>
      <TextField
        autoComplete="current-password"
        error={!!errors.password}
        fullWidth
        helperText={errors.password?.message}
        label={tAuth("settings.password.currentLabel")}
        placeholder={tAuth("settings.password.currentPlaceholder")}
        required
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="start">
                <IconButton
                  aria-label={
                    showPassword ? tAuth("hidePassword") : tAuth("showPassword")
                  }
                  edge="end"
                  onClick={() => setShowPassword((prev) => !prev)}
                  onMouseDown={handleMouseDownPassword}
                  onMouseUp={handleMouseUpPassword}
                >
                  {showPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
        type={showPassword ? "text" : "password"}
        {...register("password")}
      />
    </FormBox>
  );
};

export default TwoFactorPasswordForm;
