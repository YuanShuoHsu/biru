"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";
import { useSWRConfig } from "swr";

import {
  StyledListItemText,
  StyledOutlinedStackedListItem,
} from "@/components/FormCard";

import { authClient } from "@/lib/auth-client";

import { Delete, Edit, Key } from "@mui/icons-material";
import {
  Avatar,
  Button,
  DialogContentText,
  ListItemIcon,
  Stack,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { isPasskeysKey, type UserPasskey } from "..";
import RenameForm, { renamePasskeyFormId } from "../RenameForm";

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  backgroundColor: theme.vars.palette.action.selected,
  color: theme.vars.palette.text.secondary,
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  gap: theme.spacing(1),
}));

interface PasskeyItemProps {
  passkey: UserPasskey;
}

// https://better-auth.com/docs/plugins/passkey
const PasskeyItem = ({
  passkey: { createdAt, id, name },
}: PasskeyItemProps) => {
  const [loading, setLoading] = useState(false);

  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const { enqueueSnackbar } = useSnackbar();

  const { mutate } = useSWRConfig();

  const format = useFormatter();

  const tAuth = useTranslations("auth");

  const label = name || tAuth("settings.passkeys.unnamed");

  const handleRename = async (newName: string) => {
    const { error } = await authClient.passkey.updatePasskey({
      id,
      name: newName,
    });

    if (error) {
      enqueueSnackbar(error.message, { variant: "error" });

      return;
    }

    await mutate(isPasskeysKey);

    closeDialog();

    enqueueSnackbar(tAuth("settings.passkeys.rename.success"), {
      variant: "success",
    });
  };

  const handleRenameDialog = () =>
    setDialog({
      content: (
        <RenameForm defaultName={name ?? ""} onNameSubmit={handleRename} />
      ),
      formId: renamePasskeyFormId,
      open: true,
      title: tAuth("settings.passkeys.rename.title"),
    });

  const handleDeleteConfirm = async () => {
    try {
      await authClient.passkey.deletePasskey({
        id,
        fetchOptions: {
          onError: ({ error: { message } }) => {
            enqueueSnackbar(message, { variant: "error" });
          },
          onRequest: () => setLoading(true),
          onSuccess: async () => {
            await mutate(isPasskeysKey);

            enqueueSnackbar(tAuth("settings.passkeys.delete.success"), {
              variant: "success",
            });
          },
        },
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDialog = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tAuth.rich("settings.passkeys.delete.confirmContentText", {
            bold: (chunks) => <strong>{chunks}</strong>,
            name: label,
          })}
        </DialogContentText>
      ),
      onConfirm: handleDeleteConfirm,
      open: true,
      title: tAuth("settings.passkeys.delete.title"),
    });

  return (
    <StyledOutlinedStackedListItem
      secondaryAction={
        <ActionsStack>
          <Button
            onClick={handleRenameDialog}
            size="small"
            startIcon={<Edit fontSize="small" />}
            variant="outlined"
          >
            {tAuth("settings.passkeys.rename.label")}
          </Button>
          <Button
            color="error"
            loading={loading}
            loadingPosition="end"
            onClick={handleDeleteDialog}
            size="small"
            startIcon={<Delete fontSize="small" />}
            variant="outlined"
          >
            {tAuth("settings.passkeys.delete.label")}
          </Button>
        </ActionsStack>
      }
    >
      <ListItemIcon>
        <StyledAvatar variant="rounded">
          <Key fontSize="small" />
        </StyledAvatar>
      </ListItemIcon>
      <StyledListItemText
        primary={label}
        secondary={tAuth("settings.passkeys.createdAt", {
          date: format.dateTime(new Date(createdAt), "date"),
        })}
        slotProps={{ secondary: { variant: "caption" } }}
      />
    </StyledOutlinedStackedListItem>
  );
};

export default PasskeyItem;
