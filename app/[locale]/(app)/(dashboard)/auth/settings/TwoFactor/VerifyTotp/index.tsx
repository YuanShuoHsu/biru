"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { QRCodeSVG } from "qrcode.react";
import { useForm } from "react-hook-form";

import BackupCodes from "../BackupCodes";
import CopyButton from "../CopyButton";
import { useVerifyTotpFormSchema, type VerifyTotpForm } from "../definitions";
import useRefreshSession from "../useRefreshSession";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { authClient } from "@/lib/auth-client";

import { OpenInNew } from "@mui/icons-material";
import { Button, DialogContentText, Stack, TextField } from "@mui/material";
import { styled, useTheme } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { getErrorMessage, toFetchError } from "@/utils/errors";

const QR_CODE_SIZE = 192;

const SetupStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1.5),
}));

const ActionStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  justifyContent: "center",
  gap: theme.spacing(1),
}));

export const verifyTotpFormId = "verify-totp-form";

interface VerifyTotpProps {
  backupCodes: string[];
  totpURI: string;
}

const VerifyTotp = ({ backupCodes, totpURI }: VerifyTotpProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const refreshSession = useRefreshSession();

  const verifyTotpFormSchema = useVerifyTotpFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<VerifyTotpForm>({
    defaultValues: { code: "" },
    resolver: zodResolver(verifyTotpFormSchema),
  });

  const { enqueueSnackbar } = useSnackbar();

  const theme = useTheme();

  const tAuth = useTranslations("auth");

  const secret = new URL(totpURI).searchParams.get("secret") ?? "";

  const onSubmit = handleSubmit(async ({ code }: VerifyTotpForm) => {
    setDialog({ confirmLoading: true });

    try {
      // https://www.better-auth.com/docs/plugins/2fa#enabling-2fa
      const { error } = await authClient.twoFactor.verifyTotp({ code });
      if (error) throw toFetchError(error);
    } catch (error) {
      setDialog({ confirmLoading: false });

      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      return;
    }

    setDialog({
      confirmLoading: false,
      confirmText: tAuth("settings.twoFactor.backupCodes.done"),
      content: <BackupCodes backupCodes={backupCodes} />,
      formId: undefined,
      showCancel: false,
      title: tAuth("settings.twoFactor.backupCodes.title"),
    });

    enqueueSnackbar(tAuth("settings.twoFactor.enable.success"), {
      variant: "success",
    });

    await refreshSession();
  });

  return (
    <FormBox id={verifyTotpFormId} onSubmit={onSubmit}>
      <DialogContentText>
        {tAuth("settings.twoFactor.enable.scanDescription")}
      </DialogContentText>
      <SetupStack>
        {/* https://github.com/zpao/qrcode.react/tree/v4.2.0#qrcodesvg */}
        <QRCodeSVG
          bgColor={theme.palette.common.white}
          fgColor={theme.palette.common.black}
          marginSize={4}
          size={QR_CODE_SIZE}
          title={tAuth("settings.twoFactor.enable.qrCodeTitle")}
          value={totpURI}
        />
        <ActionStack direction="row">
          <Button
            href={totpURI}
            size="small"
            startIcon={<OpenInNew />}
            variant="outlined"
          >
            {tAuth("settings.twoFactor.enable.openInApp")}
          </Button>
          <CopyButton
            copiedMessage={tAuth("settings.twoFactor.enable.copiedSecret")}
            label={tAuth("settings.twoFactor.enable.copySecret")}
            text={secret}
          />
        </ActionStack>
      </SetupStack>
      <TextField
        autoComplete="one-time-code"
        error={!!errors.code}
        fullWidth
        helperText={errors.code?.message}
        label={tAuth("twoFactor.code.label")}
        placeholder={tAuth("twoFactor.code.placeholder")}
        required
        slotProps={{ htmlInput: { inputMode: "numeric" } }}
        {...register("code")}
      />
    </FormBox>
  );
};

export default VerifyTotp;
