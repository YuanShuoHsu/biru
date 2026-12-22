"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useForm, useWatch } from "react-hook-form";

import {
  LEADERBOARD_NICKNAME_MAX_LENGTH,
  type LeaderboardProfileForm,
  useLeaderboardProfileFormSchema,
} from "./definitions";
import LeaderboardConsent from "../LeaderboardConsent";

import FormBox from "@/components/FormBox";
import ListRadioGroup from "@/components/ListRadioGroup";

import { zodResolver } from "@hookform/resolvers/zod";

import { Checkbox, FormControlLabel, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { leaderboardDisplayValues } from "@/types/api";
import type {
  LeaderboardDisplay,
  LeaderboardProfile,
  UpdateLeaderboardProfileDto,
} from "@/types/leaderboards";

import { getErrorMessage } from "@/utils/errors";

export const editLeaderboardProfileFormId = "edit-leaderboard-profile-form";

interface EditLeaderboardProfileProps {
  draft?: LeaderboardProfileForm;
  onSave: (body: UpdateLeaderboardProfileDto) => Promise<void>;
  profile: LeaderboardProfile;
}

const EditLeaderboardProfile = ({
  draft,
  onSave,
  profile,
}: EditLeaderboardProfileProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const leaderboardProfileFormSchema = useLeaderboardProfileFormSchema();

  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<LeaderboardProfileForm>({
    defaultValues: draft ?? {
      display: profile.display,
      nickname: profile.nickname ?? "",
      memberAvatar: profile.memberAvatar,
    },
    resolver: zodResolver(leaderboardProfileFormSchema),
  });

  const [display, memberAvatar] = useWatch({
    control,
    name: ["display", "memberAvatar"],
  });

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");

  const save = async (body: UpdateLeaderboardProfileDto) => {
    setDialog({ confirmLoading: true });

    try {
      await onSave(body);

      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    setDialog({ confirmLoading: false });
  };

  const onSubmit = handleSubmit(async (values: LeaderboardProfileForm) => {
    const {
      display: displayValue,
      nickname,
      memberAvatar: memberAvatarValue,
    } = values;

    if (displayValue === "anonymous") return save({ display: displayValue });

    const body: UpdateLeaderboardProfileDto = {
      consent: true,
      display: displayValue,
      ...(displayValue === "nickname" && {
        memberAvatar: memberAvatarValue,
        nickname,
      }),
    };
    const publishesMore =
      displayValue !== profile.display ||
      (displayValue === "nickname" &&
        (nickname !== profile.nickname ||
          (memberAvatarValue && !profile.memberAvatar)));

    if (!publishesMore) return save(body);

    setDialog({
      confirmText: tAuth("settings.leaderboard.consent.action"),
      content: (
        <LeaderboardConsent
          display={displayValue}
          maskedName={profile.maskedName}
          memberAvatar={displayValue === "name" || memberAvatarValue}
          nickname={nickname}
        />
      ),
      formId: undefined,
      onConfirm: async () => {
        try {
          await onSave(body);
        } catch (error) {
          setDialog({
            confirmText: tAuth("settings.saveChanges"),
            content: (
              <EditLeaderboardProfile
                draft={values}
                onSave={onSave}
                profile={profile}
              />
            ),
            formId: editLeaderboardProfileFormId,
            onConfirm: undefined,
            title: tAuth("settings.leaderboard.edit"),
          });

          throw error;
        }
      },
      title: tAuth("settings.leaderboard.consent.title"),
    });
  });

  return (
    <FormBox id={editLeaderboardProfileFormId} onSubmit={onSubmit}>
      <ListRadioGroup
        error={!!errors.display}
        helperText={errors.display?.message}
        inputRef={register("display").ref}
        label={tAuth("settings.leaderboard.displayLabel")}
        onChange={(_, value) =>
          setValue("display", value as LeaderboardDisplay)
        }
        options={leaderboardDisplayValues.map((value) => ({
          label: tAuth(`settings.leaderboard.display.${value}.label`),
          secondary: tAuth(`settings.leaderboard.display.${value}.secondary`, {
            maskedName: profile.maskedName,
          }),
          value,
        }))}
        required
        value={display}
      />
      {display === "nickname" && (
        <>
          <TextField
            error={!!errors.nickname}
            fullWidth
            helperText={
              errors.nickname?.message ||
              tAuth("settings.leaderboard.nickname.hint", {
                max: LEADERBOARD_NICKNAME_MAX_LENGTH,
              })
            }
            label={tAuth("settings.leaderboard.nickname.label")}
            required
            {...register("nickname")}
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={memberAvatar}
                size="small"
                {...register("memberAvatar")}
              />
            }
            label={tAuth("settings.leaderboard.memberAvatar")}
            slotProps={{ typography: { variant: "body2" } }}
          />
        </>
      )}
    </FormBox>
  );
};

export default EditLeaderboardProfile;
