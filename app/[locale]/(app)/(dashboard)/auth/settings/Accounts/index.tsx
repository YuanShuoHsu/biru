"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";
import { useSWRConfig } from "swr";

import AccountItem from "./AccountItem";
import OtherAccountItem from "./OtherAccountItem";

import ErrorAlert from "@/components/ErrorAlert";
import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { useRouter } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import { Logout, SwitchAccount } from "@mui/icons-material";
import { Button, DialogContentText, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import useDeviceSessions, {
  deviceSessionsKey,
} from "@/hooks/useDeviceSessions";
import { useSession } from "@/hooks/useSession";

import { useAuthStore } from "@/providers/auth-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const Accounts = () => {
  const [loading, setLoading] = useState(false);

  const session = useSession();
  const { setSession } = useAuthStore((state) => state);
  const { setDialog } = useDialogStore((state) => state);

  const router = useRouter();

  const { enqueueSnackbar } = useSnackbar();

  const { mutate } = useSWRConfig();
  const {
    data: accounts = [],
    error,
    mutate: mutateAccounts,
  } = useDeviceSessions();
  const otherAccounts = accounts.filter(
    ({ session: { token } }) => token !== session?.session.token,
  );

  const tAuth = useTranslations("auth");

  const handleRevokeCurrentConfirm = async () => {
    if (!session) return;

    try {
      await authClient.multiSession.revoke({
        sessionToken: session.session.token,
        fetchOptions: {
          onError: ({ error: { message } }) => {
            enqueueSnackbar(message, { variant: "error" });
          },
          onRequest: () => setLoading(true),
          onSuccess: async () => {
            const result = await authClient.getSession().catch(() => null);
            const refreshed = !!result && !result.error;
            const hasNextAccount = refreshed && !!result.data;
            if (refreshed) setSession(result.data);
            if (!refreshed || hasNextAccount) router.refresh();

            await mutate((key) => hasNextAccount || key === deviceSessionsKey);

            enqueueSnackbar(
              <span>
                {tAuth.rich("signOut.success", {
                  bold: (chunks) => <strong>{chunks}</strong>,
                  email: session.user.email,
                })}
              </span>,
              { variant: "success" },
            );

            if (refreshed && !result.data) router.replace("/auth/sign-in");
          },
        },
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeCurrentDialog = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tAuth.rich("signOut.confirmContentText", {
            bold: (chunks) => <strong>{chunks}</strong>,
            email: session?.user.email || "",
          })}
        </DialogContentText>
      ),
      onConfirm: handleRevokeCurrentConfirm,
      open: true,
      title: tAuth("signOut.label"),
    });

  return (
    <FormCard>
      <StyledCardHeader
        avatar={<SwitchAccount color="primary" />}
        subheader={tAuth("settings.accounts.subtitle")}
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("settings.accounts.manage")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        {session && (
          <AccountItem
            secondaryAction={
              <Button
                loading={loading}
                loadingPosition="end"
                onClick={handleRevokeCurrentDialog}
                size="small"
                startIcon={<Logout fontSize="small" />}
                variant="outlined"
              >
                {tAuth("signOut.label")}
              </Button>
            }
            user={session.user}
          />
        )}
        {error && <ErrorAlert onRetry={() => mutateAccounts()} />}
        {otherAccounts.map(({ session: { token }, user }) => (
          <OtherAccountItem key={token} token={token} user={user} />
        ))}
      </StyledCardContent>
    </FormCard>
  );
};

export default Accounts;
