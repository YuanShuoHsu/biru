"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useForm } from "react-hook-form";

import {
  type ReferralCodeForm,
  useReferralCodeFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { DialogContentText, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { BindReferralDto } from "@/types/referrals";

import { getErrorMessage } from "@/utils/errors";
import { sendRequest } from "@/utils/fetcher";

export const referralCodeFormId = "referral-code-form";

interface ReferralCodeFormProps {
  onBind: () => void;
}

const ReferralCodeForm = ({ onBind }: ReferralCodeFormProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");

  const {
    formState: { errors },
    handleSubmit,
    register,
    setError,
  } = useForm<ReferralCodeForm>({
    defaultValues: { code: "" },
    resolver: zodResolver(useReferralCodeFormSchema()),
  });

  const onSubmit = handleSubmit(async ({ code }) => {
    setDialog({ confirmLoading: true });

    try {
      await sendRequest<null, BindReferralDto>()("/api/users/me/referral", {
        arg: { code },
      });

      closeDialog();

      enqueueSnackbar(tAuth("referral.bind.success"), { variant: "success" });

      onBind();
    } catch (error) {
      setError("code", { message: getErrorMessage(error) });
    } finally {
      setDialog({ confirmLoading: false });
    }
  });

  return (
    <FormBox id={referralCodeFormId} onSubmit={onSubmit}>
      <DialogContentText>
        {tAuth("referral.bind.description")}
      </DialogContentText>
      <TextField
        autoComplete="off"
        error={!!errors.code}
        fullWidth
        helperText={errors.code?.message}
        label={tAuth("referral.code")}
        required
        slotProps={{ htmlInput: { autoCapitalize: "characters" } }}
        {...register("code")}
      />
    </FormBox>
  );
};

export default ReferralCodeForm;
