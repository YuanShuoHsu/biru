"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";

import {
  StyledListItemText,
  StyledOutlinedListItem,
} from "@/components/FormCard";
import LineVerificationNotice from "@/components/LineVerificationNotice";

import { useLinkSocial } from "@/hooks/useLinkSocial";
import useListAccounts from "@/hooks/useListAccounts";

import { authClient } from "@/lib/auth-client";

import { Link as LinkIcon, LinkOff as LinkOffIcon } from "@mui/icons-material";
import {
  Avatar,
  Button,
  DialogContentText,
  ListItemIcon,
  styled,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Provider } from "..";

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  backgroundColor: theme.vars.palette.action.selected,
  color: theme.vars.palette.text.secondary,
}));

const ProviderRow = ({ id, Icon, label }: Provider) => {
  const [unlinking, setUnlinking] = useState(false);

  const { setDialog } = useDialogStore((state) => state);

  const { data: accounts, mutate } = useListAccounts();
  const linkedAccount = accounts?.find(({ providerId }) => providerId === id);

  const { link, loading } = useLinkSocial(id);

  const isLine = id === "line";

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");

  const handleLinkDialog = () => {
    setDialog({
      content: isLine ? (
        <LineVerificationNotice />
      ) : (
        <DialogContentText>
          {tAuth.rich("settings.linkedAccounts.confirmLinkContentText", {
            bold: (chunks) => <strong>{chunks}</strong>,
            provider: label,
          })}
        </DialogContentText>
      ),
      onConfirm: link,
      open: true,
      title: isLine
        ? tAuth("lineVerification.title")
        : tAuth("settings.linkedAccounts.link"),
    });
  };

  const handleUnlinkConfirm = async () => {
    if (!linkedAccount) return;

    try {
      await authClient.unlinkAccount(
        { accountId: linkedAccount.id },
        {
          onRequest: () => setUnlinking(true),
          onError: ({ error: { message } }) => {
            enqueueSnackbar(message, { variant: "error" });
          },
          onSuccess: () => {
            mutate();

            enqueueSnackbar(
              tAuth("settings.linkedAccounts.unlinkSuccess", {
                provider: label,
              }),
              { variant: "success" },
            );
          },
        },
      );
    } finally {
      setUnlinking(false);
    }
  };

  const handleUnlinkDialog = () => {
    setDialog({
      content: (
        <DialogContentText>
          {tAuth.rich("settings.linkedAccounts.confirmUnlinkContentText", {
            bold: (chunks) => <strong>{chunks}</strong>,
            provider: label,
          })}
        </DialogContentText>
      ),
      onConfirm: handleUnlinkConfirm,
      open: true,
      title: tAuth("settings.linkedAccounts.unlink"),
    });
  };

  const secondaryAction = linkedAccount ? (
    <Button
      color="error"
      loading={unlinking}
      onClick={handleUnlinkDialog}
      size="small"
      startIcon={<LinkOffIcon />}
      variant="outlined"
    >
      {tAuth("settings.linkedAccounts.unlink")}
    </Button>
  ) : (
    <Button
      loading={loading}
      onClick={handleLinkDialog}
      size="small"
      startIcon={<LinkIcon />}
      variant="outlined"
    >
      {tAuth("settings.linkedAccounts.link")}
    </Button>
  );

  return (
    <StyledOutlinedListItem secondaryAction={secondaryAction}>
      <ListItemIcon>
        <StyledAvatar variant="rounded">
          <Icon />
        </StyledAvatar>
      </ListItemIcon>
      <StyledListItemText
        primary={label}
        secondary={
          isLine
            ? tAuth("lineVerification.subtitle")
            : tAuth(
                linkedAccount
                  ? "settings.linkedAccounts.linkedSubtitle"
                  : "settings.linkedAccounts.subtitle",
                { provider: label },
              )
        }
        slotProps={{ secondary: { variant: "caption" } }}
      />
    </StyledOutlinedListItem>
  );
};

export default ProviderRow;
