"use client";

import dayjs, { type Dayjs } from "dayjs";
import { type CountryCode, parsePhoneNumberWithError } from "libphonenumber-js";
import { useLocale, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useSWRConfig } from "swr";

import { type ProfileForm, useProfileFormSchema } from "./definitions";
import { isLeaderboardProfileKey } from "../../Leaderboard";

import CountryAutocomplete from "@/components/CountryAutocomplete";
import FormBox from "@/components/FormBox";
import TextMaskCustom from "@/components/TextMaskCustom";
import UploadAvatars from "@/components/UploadAvatars";

import { LocaleEnum } from "@/enums/Locale";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";
import { useSession } from "@/hooks/useSession";

import { authClient } from "@/lib/auth-client";

import {
  Checkbox,
  FormControlLabel,
  Grid,
  Stack,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import type { FieldRef } from "@mui/x-date-pickers/models";

import { useAuthStore } from "@/providers/auth-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";

import { formatFullName } from "@/utils/auth";
import { getPhoneDefaults, getPhoneFormatting } from "@/utils/countries";
import { getErrorMessage } from "@/utils/errors";

const StyledStack = styled(Stack)({
  width: "100%",
});

const StyledGrid = styled(Grid)({
  width: "100%",
});

const PROFILE_UPLOAD_AVATAR_KEY = "profile-upload-avatar";

const INVALID_DATE = "Invalid Date";

const toBirthDateValue = (value: Date | string | null | undefined): string =>
  value ? new Date(value).toISOString().slice(0, 10) : "";

const EditProfile = () => {
  const session = useSession();
  const { setSession } = useAuthStore((state) => state);
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const { mutate } = useSWRConfig();

  const locale = useLocale();

  const profileFormSchema = useProfileFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setError,
    setValue,
  } = useForm<ProfileForm>({
    defaultValues: {
      lastName: session?.user.lastName || "",
      firstName: session?.user.firstName || "",
      bio: session?.user.bio || "",
      birthDate: toBirthDateValue(session?.user.birthDate),
      ...getPhoneDefaults(session?.user.phoneNumber, locale),
      emailSubscribed: session?.user.emailSubscribed ?? false,
    },
    resolver: zodResolver(profileFormSchema),
  });

  const [birthDate, countryCode, telephone, emailSubscribed] = useWatch({
    control,
    name: ["birthDate", "countryCode", "telephone", "emailSubscribed"],
  });

  // DatePicker 收到新的物件時，會清空還沒組成有效日期的內容
  const birthDatePickerValue = useMemo(
    () => (birthDate ? dayjs(birthDate) : null),
    [birthDate],
  );
  const birthDateFieldRef = useRef<FieldRef<Dayjs | null>>(null);

  const { mask, placeholder } = getPhoneFormatting(countryCode);

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");

  const avatarSrc = useUploadAvatarSrc(
    PROFILE_UPLOAD_AVATAR_KEY,
    session?.user.image,
  );
  const isAvatarDirty = avatarSrc !== (session?.user.image || null);

  const onSubmitHandler = async ({
    lastName,
    firstName,
    bio,
    birthDate: birthDateValue,
    countryCode: countryCodeValue,
    telephone: telephoneValue,
    emailSubscribed: emailSubscribedValue,
  }: ProfileForm) => {
    // 只填了部分年月日時，DatePicker 的值是 null，和清空無法區分
    const isBirthDateIncomplete =
      !birthDateValue &&
      birthDateFieldRef.current?.getSections().some(({ value }) => value);
    if (isBirthDateIncomplete)
      return setError("birthDate", {
        message: tValidation("birthDate.invalid"),
      });

    const name = formatFullName(
      session?.user.lang ?? locale,
      firstName,
      lastName,
    );

    setDialog({ confirmLoading: true });

    try {
      await authClient.updateUser({
        ...(isAvatarDirty && { image: avatarSrc }),
        lastName,
        firstName,
        name,
        bio,
        birthDate: birthDateValue ? new Date(birthDateValue) : null,
        phoneNumber: telephoneValue
          ? parsePhoneNumberWithError(
              telephoneValue,
              countryCodeValue as CountryCode,
            ).number
          : "",
        emailSubscribed: emailSubscribedValue,
        fetchOptions: {
          onError: ({ error: { message } }) => {
            enqueueSnackbar(message, {
              variant: "error",
            });
          },
          onSuccess: async () => {
            const result = await authClient.getSession().catch(() => null);
            if (result && !result.error) setSession(result.data);

            await mutate(isLeaderboardProfileKey);

            closeDialog();

            enqueueSnackbar(tAuth("settings.profile.success", { name }), {
              variant: "success",
            });
          },
        },
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    setDialog({ confirmLoading: false });
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="edit-profile-form" onSubmit={onSubmit}>
      <UploadAvatars
        initialSrc={session?.user.image}
        key={session?.user.id}
        uploadKey={PROFILE_UPLOAD_AVATAR_KEY}
      />
      <StyledStack
        direction={locale === LocaleEnum.En ? "row-reverse" : "row"}
        spacing={2}
      >
        <TextField
          autoComplete="family-name"
          error={!!errors.lastName}
          fullWidth
          helperText={errors.lastName?.message}
          label={`${tAuth("lastName.label")} ${tCommon("optional")}`}
          placeholder={tAuth("lastName.placeholder")}
          {...register("lastName")}
        />
        <TextField
          autoComplete="given-name"
          error={!!errors.firstName}
          fullWidth
          helperText={errors.firstName?.message}
          label={tAuth("firstName.label")}
          placeholder={tAuth("firstName.placeholder")}
          required
          {...register("firstName")}
        />
      </StyledStack>
      <DatePicker
        disableFuture
        label={`${tAuth("birthDate.label")} ${tCommon("optional")}`}
        slotProps={{
          field: { clearable: true, fieldRef: birthDateFieldRef },
          textField: {
            error: errors.birthDate ? true : undefined,
            fullWidth: true,
            helperText: errors.birthDate?.message || tAuth("birthDate.hint"),
          },
        }}
        value={birthDatePickerValue}
        onChange={(date) =>
          setValue(
            "birthDate",
            !date
              ? ""
              : date.isValid()
                ? date.format("YYYY-MM-DD")
                : INVALID_DATE,
            { shouldDirty: true, shouldValidate: isSubmitted },
          )
        }
      />
      <StyledGrid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <CountryAutocomplete
            error={!!errors.countryCode}
            helperText={errors.countryCode?.message}
            label={tAuth("countryCode.label")}
            placeholder={tAuth("countryCode.placeholder")}
            required
            value={countryCode}
            {...register("countryCode")}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            autoComplete="tel"
            error={!!errors.telephone}
            fullWidth
            helperText={errors.telephone?.message}
            label={`${tAuth("telephone.label")} ${tCommon("optional")}`}
            slotProps={{
              input: {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                inputComponent: TextMaskCustom as any,
                inputProps: { mask, placeholder },
              },
            }}
            type="tel"
            value={telephone}
            {...register("telephone")}
          />
        </Grid>
      </StyledGrid>
      <TextField
        error={!!errors.bio}
        fullWidth
        helperText={errors.bio?.message}
        label={`${tAuth("bio.label")} ${tCommon("optional")}`}
        maxRows={4}
        multiline
        placeholder={tAuth("bio.placeholder")}
        slotProps={{ htmlInput: { maxLength: 160 } }}
        {...register("bio")}
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={emailSubscribed}
            size="small"
            {...register("emailSubscribed")}
          />
        }
        label={tAuth("emailUpdates")}
        slotProps={{ typography: { variant: "body2" } }}
      />
    </FormBox>
  );
};

export default EditProfile;
