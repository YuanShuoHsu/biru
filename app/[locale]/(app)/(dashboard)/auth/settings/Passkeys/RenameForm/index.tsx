"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useForm } from "react-hook-form";

import {
  type RenamePasskeyForm,
  useRenamePasskeyFormSchema,
} from "../definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { getErrorMessage } from "@/utils/errors";

export const renamePasskeyFormId = "rename-passkey-form";

interface RenameFormProps {
  defaultName: string;
  onNameSubmit: (name: string) => Promise<void>;
}

const RenameForm = ({ defaultName, onNameSubmit }: RenameFormProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const renamePasskeyFormSchema = useRenamePasskeyFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<RenamePasskeyForm>({
    defaultValues: { name: defaultName },
    resolver: zodResolver(renamePasskeyFormSchema),
  });

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");

  const onSubmit = handleSubmit(async ({ name }: RenamePasskeyForm) => {
    setDialog({ confirmLoading: true });

    try {
      await onNameSubmit(name);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    setDialog({ confirmLoading: false });
  });

  return (
    <FormBox id={renamePasskeyFormId} onSubmit={onSubmit}>
      <TextField
        autoFocus
        error={!!errors.name}
        fullWidth
        helperText={errors.name?.message}
        label={tAuth("settings.passkeys.rename.nameLabel")}
        required
        {...register("name")}
      />
    </FormBox>
  );
};

export default RenameForm;
