"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useForm } from "react-hook-form";

import { type EmailForm, useEmailFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { useSession } from "@/hooks/useSession";

import { zodResolver } from "@hookform/resolvers/zod";

import { authClient } from "@/lib/auth-client";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { getErrorMessage } from "@/utils/errors";

const ChangeEmail = () => {
  const session = useSession();
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const emailFormSchema = useEmailFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<EmailForm>({
    defaultValues: { email: session?.user.email || "" },
    resolver: zodResolver(emailFormSchema),
  });

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");

  const onSubmit = handleSubmit(async ({ email }: EmailForm) => {
    setDialog({ confirmLoading: true });

    try {
      await authClient.changeEmail({
        newEmail: email,
        callbackURL: "/auth/settings",
        fetchOptions: {
          onError: ({ error: { message } }) => {
            enqueueSnackbar(message, {
              variant: "error",
            });
          },
          onSuccess: () => {
            closeDialog();

            enqueueSnackbar(
              <span>
                {tAuth.rich("settings.email.success", {
                  bold: (chunks) => <strong>{chunks}</strong>,
                  email: session?.user.email || "",
                })}
              </span>,
              { variant: "success" },
            );
          },
        },
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    setDialog({ confirmLoading: false });
  });

  return (
    <FormBox id="change-email-form" onSubmit={onSubmit}>
      <TextField
        autoComplete="email"
        error={!!errors.email}
        fullWidth
        helperText={errors.email?.message || tAuth("settings.email.hint")}
        label={tAuth("email.label")}
        placeholder={tAuth("email.placeholder")}
        required
        type="email"
        {...register("email")}
      />
    </FormBox>
  );
};

export default ChangeEmail;
