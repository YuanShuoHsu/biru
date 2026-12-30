"use client";

import { type CountryCode, parsePhoneNumberWithError } from "libphonenumber-js";
import { useLocale, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR, { useSWRConfig } from "swr";

import {
  type ReservationChoice,
  type ReservationFormValues,
  useReservationFormSchema,
} from "./definitions";

import CountryAutocomplete from "@/components/CountryAutocomplete";
import FormCard, { StyledCardContent } from "@/components/FormCard";
import TextMaskCustom from "@/components/TextMaskCustom";

import { query } from "@/constants/query";
import { RESERVATION_NOTE_MAX_LENGTH } from "@/constants/reservations";

import { useReservationFormats } from "@/hooks/useReservationFormats";
import { useSession } from "@/hooks/useSession";

import { useRouter } from "@/i18n/navigation";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Alert,
  Button,
  FormControl,
  FormHelperText,
  FormLabel,
  Grid,
  MenuItem,
  Skeleton,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";
import type {
  CreateReservationDto,
  ReservationAvailabilityResponse,
  ReservationDatesResponse,
  ReservationResponse,
  UpdateReservationDto,
} from "@/types/reservations";

import { formatFullName } from "@/utils/auth";
import { getPhoneDefaults, getPhoneFormatting } from "@/utils/countries";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const SlotLabel = styled(FormLabel)(({ theme }) => ({
  marginBottom: theme.spacing(1),
}));

const SlotToggleButtonGroup = styled(ToggleButtonGroup)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fill, minmax(${theme.spacing(10)}, 1fr))`,
  gap: theme.spacing(1),

  "& .MuiToggleButtonGroup-grouped": {
    border: `1px solid ${theme.vars.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    margin: 0,
  },
}));

const SlotSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(12),
}));

interface ReservationFormProps {
  choice?: Partial<ReservationChoice>;
  dates: ReservationDatesResponse;
  organization: OrganizationResponse;
  reservation?: ReservationResponse;
}

const ReservationForm = ({
  choice,
  dates: { dates, maxPartySize },
  organization,
  reservation,
}: ReservationFormProps) => {
  const session = useSession();

  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );

  const { mutate: mutateCache } = useSWRConfig();

  const { enqueueSnackbar } = useSnackbar();

  const locale = useLocale();

  const router = useRouter();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");
  const tReservations = useTranslations("reservations");

  const { formatDate, formatTime } = useReservationFormats();

  const reservationFormSchema = useReservationFormSchema();

  const phoneDefaults = getPhoneDefaults(
    reservation?.phoneNumber ?? session?.user.phoneNumber,
    locale,
  );

  const {
    control,
    formState: { errors, isSubmitted, isSubmitting },
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<ReservationFormValues>({
    defaultValues: {
      countryCode: phoneDefaults.countryCode || "",
      date: reservation?.serviceDate ?? choice?.date ?? "",
      name:
        reservation?.name ??
        (session
          ? formatFullName(
              session.user.lang,
              session.user.firstName,
              session.user.lastName,
            )
          : ""),
      note: reservation?.note ?? "",
      partySize: String(reservation?.partySize ?? choice?.partySize ?? ""),
      startAt: reservation?.startAt ?? choice?.startAt ?? "",
      telephone: phoneDefaults.telephone,
    },
    resolver: zodResolver(reservationFormSchema),
  });

  const [countryCode, date, partySize, startAt, telephone] = useWatch({
    control,
    name: ["countryCode", "date", "partySize", "startAt", "telephone"],
  });

  const { mask, placeholder } = getPhoneFormatting(countryCode);

  const reservationsUrl = `/api/organizations/${organization.slug}/reservations`;

  const {
    data: { slots } = {},
    isLoading,
    mutate,
  } = useSWR<ReservationAvailabilityResponse>(
    date && partySize
      ? getHref(`${reservationsUrl}/availability`, {
          date,
          partySize,
          reservationId: reservation?.id,
        })
      : null,
  );

  const selected = slots?.find(
    (slot) => slot.available && slot.startAt === startAt,
  );

  // 換了選擇就是另一筆訂位；沿用冪等鍵會拿回上一次送出、但沒收到回應的那筆
  const changeChoice = (field: keyof ReservationChoice, value: string) => {
    setValue(field, value, { shouldValidate: isSubmitted });
    if (field === "date") setValue("startAt", "");
    setIdempotencyKey(crypto.randomUUID());
  };

  const handleChoiceChange =
    (field: "date" | "partySize") =>
    (event: React.ChangeEvent<HTMLInputElement>) =>
      changeChoice(field, event.target.value);

  const handleSubmitReservation = async ({
    countryCode,
    name,
    note,
    partySize,
    startAt,
    telephone,
  }: ReservationFormValues) => {
    try {
      const body = {
        name,
        note: note || null,
        partySize: Number(partySize),
        phoneNumber: parsePhoneNumberWithError(
          telephone,
          countryCode as CountryCode,
        ).number,
        startAt,
      } satisfies CreateReservationDto & UpdateReservationDto;

      const saved = await fetcher<ReservationResponse>(
        reservation ? `${reservationsUrl}/${reservation.id}` : reservationsUrl,
        {
          body: JSON.stringify(body),
          headers: {
            "Content-Type": "application/json",
            ...(!reservation && { "Idempotency-Key": idempotencyKey }),
          },
          method: reservation ? "PATCH" : "POST",
        },
      );

      enqueueSnackbar(
        reservation ? (
          tReservations("edit.success")
        ) : (
          <span>
            {tReservations.rich("success", {
              bold: (chunks) => <strong>{chunks}</strong>,
              email: session?.user.email || "",
            })}
          </span>
        ),
        { variant: "success" },
      );

      await mutateCache(`${reservationsUrl}/${saved.id}`, saved, {
        revalidate: false,
      });

      // cacheComponents 會保留離開的頁面狀態，再訂下一筆時不能沿用這次的選擇與冪等鍵
      if (!reservation) {
        reset((values) => ({
          ...values,
          date: "",
          note: "",
          partySize: "",
          startAt: "",
        }));
        setIdempotencyKey(crypto.randomUUID());
      }
      router.push(`/reservations/${organization.slug}/${saved.id}`);
      router.refresh();
    } catch (error) {
      mutate();

      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  };

  return (
    <FormCard onSubmit={handleSubmit(handleSubmitReservation)}>
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tReservations("form.title")}
        </BoldTypography>
        <TextField
          error={!!errors.partySize}
          fullWidth
          helperText={
            errors.partySize?.message ||
            tReservations("form.partySize.hint", { count: maxPartySize })
          }
          label={tReservations("form.partySize.label")}
          onChange={handleChoiceChange("partySize")}
          required
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: (selected) =>
                selected ? (
                  tReservations("partySize", { count: Number(selected) })
                ) : (
                  <em>{tReservations("form.partySize.placeholder")}</em>
                ),
            },
          }}
          value={partySize}
        >
          {Array.from({ length: maxPartySize }, (_, index) => index + 1).map(
            (count) => (
              <MenuItem key={count} value={String(count)}>
                {tReservations("partySize", { count })}
              </MenuItem>
            ),
          )}
        </TextField>
        <TextField
          error={!!errors.date}
          fullWidth
          helperText={errors.date?.message}
          label={tReservations("form.date.label")}
          onChange={handleChoiceChange("date")}
          required
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: (selected) =>
                selected ? (
                  formatDate(String(selected))
                ) : (
                  <em>{tReservations("form.date.placeholder")}</em>
                ),
            },
          }}
          value={dates.includes(date) ? date : ""}
        >
          {dates.map((value) => (
            <MenuItem key={value} value={value}>
              {formatDate(value)}
            </MenuItem>
          ))}
        </TextField>
        {date && partySize && (
          <FormControl component="fieldset" error={!!errors.startAt}>
            <SlotLabel>{tReservations("form.slot.label")}</SlotLabel>
            {isLoading && <SlotSkeleton variant="rounded" />}
            {slots && !slots.some(({ available }) => available) && (
              <Alert severity="info">
                {tReservations(
                  slots.length ? "form.slot.full" : "form.slot.empty",
                )}
              </Alert>
            )}
            {!!slots?.length && (
              <SlotToggleButtonGroup
                aria-label={tReservations("form.slot.label")}
                color="primary"
                exclusive
                onChange={(_event, value: string | null) =>
                  value && changeChoice("startAt", value)
                }
                value={selected?.startAt ?? null}
              >
                {slots.map(({ available, startAt }) => (
                  <ToggleButton
                    aria-label={
                      available
                        ? undefined
                        : tReservations("form.slot.fullOption", {
                            time: formatTime(startAt),
                          })
                    }
                    disabled={!available}
                    key={startAt}
                    value={startAt}
                  >
                    {formatTime(startAt)}
                  </ToggleButton>
                ))}
              </SlotToggleButtonGroup>
            )}
            {errors.startAt && (
              <FormHelperText>{errors.startAt.message}</FormHelperText>
            )}
          </FormControl>
        )}
        {session ? (
          <>
            <BoldTypography color="textSecondary" variant="subtitle2">
              {tReservations("form.contact")}
            </BoldTypography>
            <TextField
              autoComplete="name"
              error={!!errors.name}
              fullWidth
              helperText={errors.name?.message}
              label={tOrder("checkout.customer.name.label")}
              placeholder={tOrder("checkout.customer.name.placeholder")}
              required
              {...register("name")}
            />
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <CountryAutocomplete
                  error={!!errors.countryCode}
                  helperText={errors.countryCode?.message}
                  label={tOrder("checkout.customer.countryCode.label")}
                  placeholder={tOrder(
                    "checkout.customer.countryCode.placeholder",
                  )}
                  required
                  value={countryCode}
                  {...register("countryCode")}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  {...register("telephone")}
                  autoComplete="tel"
                  error={!!errors.telephone}
                  fullWidth
                  helperText={errors.telephone?.message}
                  label={tOrder("checkout.customer.telephone.label")}
                  onChange={(event) =>
                    setValue("telephone", event.target.value, {
                      shouldValidate: isSubmitted,
                    })
                  }
                  required
                  slotProps={{
                    input: {
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      inputComponent: TextMaskCustom as any,
                      inputProps: { mask, placeholder },
                    },
                  }}
                  type="tel"
                  value={telephone}
                />
              </Grid>
            </Grid>
            <TextField
              error={!!errors.note}
              fullWidth
              helperText={errors.note?.message}
              label={`${tReservations("form.note.label")} ${tCommon("optional")}`}
              multiline
              placeholder={tReservations("form.note.placeholder")}
              slotProps={{
                htmlInput: { maxLength: RESERVATION_NOTE_MAX_LENGTH },
              }}
              {...register("note")}
            />
            <Button
              disabled={!!slots && !selected}
              fullWidth
              loading={isSubmitting}
              size="large"
              type="submit"
              variant="contained"
            >
              {tReservations(reservation ? "edit.submit" : "form.submit")}
            </Button>
          </>
        ) : (
          <>
            <Typography color="textSecondary" variant="body2">
              {tReservations("form.signInHint")}
            </Typography>
            <Button
              disabled={!selected}
              fullWidth
              href={getHref("/auth/sign-in", {
                [query.redirectTo]: getHref(
                  `/reservations/${organization.slug}`,
                  { date, partySize, startAt },
                ),
              })}
              size="large"
              variant="contained"
            >
              {tReservations("form.signIn")}
            </Button>
          </>
        )}
      </StyledCardContent>
    </FormCard>
  );
};

export default ReservationForm;
