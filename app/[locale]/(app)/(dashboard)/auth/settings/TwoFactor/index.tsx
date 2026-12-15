"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";

import BackupCodes from "./BackupCodes";
import TwoFactorPasswordForm, { twoFactorPasswordFormId } from "./PasswordForm";
import useRefreshSession from "./useRefreshSession";
import VerifyTotp, { verifyTotpFormId } from "./VerifyTotp";

import ErrorAlert from "@/components/ErrorAlert";
import FormCard, {
  StyledCardContent,
  StyledCardHeader,
  StyledListItemText,
  StyledStackedListItem,
} from "@/components/FormCard";

import useListAccounts from "@/hooks/useListAccounts";
import { useSession } from "@/hooks/useSession";

import { authClient } from "@/lib/auth-client";

import { LockReset, PhonelinkLock, Security } from "@mui/icons-material";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const TwoFactor = ({ required }: { required: boolean }) => {
  const session = useSession();
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const { data: accounts, error, mutate } = useListAccounts();

  const refreshSession = useRefreshSession();

  const { enqueueSnackbar } = useSnackbar();

  const hasCredential = accounts?.some(
    ({ providerId }) => providerId === "credential",
  );
  const twoFactorEnabled = !!session?.user.twoFactorEnabled;

  const tAuth = useTranslations("auth");

  // https://www.better-auth.com/docs/plugins/2fa#enabling-2fa
  const handleEnable = async (password: string) => {
    const { data, error } = await authClient.twoFactor.enable({ password });

    if (error) {
      enqueueSnackbar(error.message, { variant: "error" });

      return;
    }

    if (data.method !== "totp") return;

    setDialog({
      confirmText: tAuth("twoFactor.verify"),
      content: (
        <VerifyTotp backupCodes={data.backupCodes} totpURI={data.totpURI} />
      ),
      formId: verifyTotpFormId,
    });
  };

  // https://www.better-auth.com/docs/plugins/2fa#disabling-2fa
  const handleDisable = async (password: string) => {
    const { error } = await authClient.twoFactor.disable({ password });

    if (error) {
      enqueueSnackbar(error.message, { variant: "error" });

      return;
    }

    await refreshSession();

    closeDialog();

    enqueueSnackbar(tAuth("settings.twoFactor.disable.success"), {
      variant: "success",
    });
  };

  // https://www.better-auth.com/docs/plugins/2fa#generating-backup-codes
  const handleGenerateBackupCodes = async (password: string) => {
    const { data, error } = await authClient.twoFactor.generateBackupCodes({
      password,
    });

    if (error) {
      enqueueSnackbar(error.message, { variant: "error" });

      return;
    }

    setDialog({
      confirmText: tAuth("settings.twoFactor.backupCodes.done"),
      content: <BackupCodes backupCodes={data.backupCodes} />,
      formId: undefined,
      showCancel: false,
      title: tAuth("settings.twoFactor.backupCodes.title"),
    });
  };

  const handlePasswordDialog = ({
    confirmText,
    description,
    onPasswordSubmit,
    title,
  }: {
    confirmText: string;
    description: string;
    onPasswordSubmit: (password: string) => Promise<void>;
    title: string;
  }) =>
    setDialog({
      confirmText,
      content: (
        <TwoFactorPasswordForm
          description={description}
          onPasswordSubmit={onPasswordSubmit}
        />
      ),
      formId: twoFactorPasswordFormId,
      open: true,
      title,
    });

  const handleEnableDialog = () =>
    handlePasswordDialog({
      confirmText: tAuth("settings.twoFactor.enable.continue"),
      description: tAuth("settings.twoFactor.enable.passwordHint"),
      onPasswordSubmit: handleEnable,
      title: tAuth("settings.twoFactor.enable.title"),
    });

  const handleDisableDialog = () =>
    handlePasswordDialog({
      confirmText: tAuth("settings.twoFactor.disable.label"),
      description: tAuth("settings.twoFactor.disable.passwordHint"),
      onPasswordSubmit: handleDisable,
      title: tAuth("settings.twoFactor.disable.title"),
    });

  const handleGenerateBackupCodesDialog = () =>
    handlePasswordDialog({
      confirmText: tAuth("settings.twoFactor.backupCodes.regenerate"),
      description: tAuth("settings.twoFactor.backupCodes.regenerateHint"),
      onPasswordSubmit: handleGenerateBackupCodes,
      title: tAuth("settings.twoFactor.backupCodes.regenerate"),
    });

  return (
    <FormCard>
      <StyledCardHeader
        avatar={<Security color="primary" />}
        subheader={
          hasCredential === false
            ? tAuth("settings.twoFactor.noPassword.subtitle")
            : tAuth("settings.twoFactor.subtitle")
        }
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("settings.twoFactor.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        {required && (
          <Alert severity="warning">
            {twoFactorEnabled
              ? tAuth("settings.twoFactor.required.signInAgain")
              : hasCredential === false
                ? tAuth("settings.twoFactor.required.setPassword")
                : tAuth("settings.twoFactor.required.enable")}
          </Alert>
        )}
        {error ? (
          <ErrorAlert onRetry={() => mutate()} />
        ) : (
          hasCredential && (
            <StyledStackedListItem
              disablePadding
              secondaryAction={
                twoFactorEnabled ? (
                  <ActionsStack>
                    <Button
                      onClick={handleGenerateBackupCodesDialog}
                      size="small"
                      startIcon={<LockReset />}
                      variant="outlined"
                    >
                      {tAuth("settings.twoFactor.backupCodes.regenerate")}
                    </Button>
                    <Button
                      color="error"
                      onClick={handleDisableDialog}
                      size="small"
                      variant="outlined"
                    >
                      {tAuth("settings.twoFactor.disable.label")}
                    </Button>
                  </ActionsStack>
                ) : (
                  <Button
                    onClick={handleEnableDialog}
                    size="small"
                    startIcon={<PhonelinkLock />}
                    variant="outlined"
                  >
                    {tAuth("settings.twoFactor.enable.label")}
                  </Button>
                )
              }
            >
              <StyledListItemText
                primary={tAuth("settings.twoFactor.authenticator.label")}
                secondary={
                  twoFactorEnabled
                    ? tAuth("settings.twoFactor.authenticator.enabled")
                    : tAuth("settings.twoFactor.authenticator.disabled")
                }
                slotProps={{ secondary: { variant: "caption" } }}
              />
            </StyledStackedListItem>
          )
        )}
      </StyledCardContent>
    </FormCard>
  );
};

export default TwoFactor;
