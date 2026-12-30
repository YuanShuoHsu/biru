"use client";

import { type CountryCode, parsePhoneNumberWithError } from "libphonenumber-js";
import { useLocale, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState, useSyncExternalStore } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type WaitlistFormValues, useWaitlistFormSchema } from "./definitions";
import TabletRejoin from "./TabletRejoin";
import TabletWaitlistTicket from "./TabletWaitlistTicket";
import WaitlistRejoin from "./WaitlistRejoin";

import CountryAutocomplete from "@/components/CountryAutocomplete";
import FormCard, { StyledCardContent } from "@/components/FormCard";
import StatTile from "@/components/StatTile";
import TextMaskCustom from "@/components/TextMaskCustom";

import { zodResolver } from "@hookform/resolvers/zod";

import { usePublicWaitlistStatus } from "@/hooks/usePublicWaitlistStatus";
import { useSession } from "@/hooks/useSession";

import { useRouter } from "@/i18n/navigation";

import {
  AccessTime,
  Campaign,
  EventSeat,
  HourglassTop,
  People,
  QrCodeScanner,
} from "@mui/icons-material";
import {
  Alert,
  Button,
  Card,
  Divider,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useTablet } from "@/providers/tablet-provider";

import type { OrganizationResponse } from "@/types/organizations";
import type {
  CreateWaitlistTicketDto,
  WaitlistErrorResponse,
  WaitlistStatusResponse,
  WaitlistTicketResponse,
} from "@/types/waitlist";

import {
  enableAlerts,
  getNotificationPermission,
  subscribeNotificationPermission,
  subscribePush,
} from "@/utils/alerts";
import { formatFullName } from "@/utils/auth";
import { getPhoneDefaults, getPhoneFormatting } from "@/utils/countries";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";
import { getWaitlistErrorCode, getWaitlistUnavailable } from "@/utils/waitlist";

type WaitlistConflictError = FetchError & {
  info?: Pick<WaitlistErrorResponse, "ticketId">;
};

const StyledStack = styled(Stack)(({ theme }) => ({
  alignSelf: "center",
  gap: theme.spacing(2),
  maxWidth: theme.breakpoints.values.sm,
  width: "100%",
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const GroupRowStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const GroupLabelStack = styled(Stack)(({ theme }) => ({
  flexShrink: 0,
  width: theme.spacing(9),

  [theme.breakpoints.down("sm")]: {
    alignItems: "center",
    columnGap: theme.spacing(1),
    flexDirection: "row",
    width: "100%",
  },
}));

const PartySizeStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  color: theme.vars.palette.text.secondary,
  gap: theme.spacing(0.5),
}));

interface WaitlistProps {
  hasQrSession: boolean;
  organization: OrganizationResponse;
  status: WaitlistStatusResponse;
}

const Waitlist = ({
  hasQrSession,
  organization,
  status: initialStatus,
}: WaitlistProps) => {
  const tablet = useTablet();

  const signedInSession = useSession();
  const session = tablet ? null : signedInSession;

  const [tabletTicket, setTabletTicket] =
    useState<WaitlistTicketResponse | null>(null);
  const [hasRejoined, setHasRejoined] = useState(false);

  const [qrRejected, setQrRejected] = useState(false);
  const [previousHasQrSession, setPreviousHasQrSession] =
    useState(hasQrSession);

  if (hasQrSession !== previousHasQrSession) {
    setPreviousHasQrSession(hasQrSession);
    setQrRejected(false);
  }

  const canTakeTicket = hasQrSession && !qrRejected;

  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );

  const { enqueueSnackbar } = useSnackbar();

  const locale = useLocale();

  const router = useRouter();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");
  const tReservations = useTranslations("reservations");
  const tWaitlist = useTranslations("waitlist");

  const waitlistFormSchema = useWaitlistFormSchema();

  const { mutate, status } = usePublicWaitlistStatus(
    organization,
    initialStatus,
  );

  const phoneDefaults = getPhoneDefaults(session?.user.phoneNumber, locale);

  const {
    control,
    formState: { errors, isSubmitted, isSubmitting },
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<WaitlistFormValues>({
    defaultValues: {
      countryCode: phoneDefaults.countryCode || "",
      email: session?.user.email || "",
      name: session
        ? formatFullName(
            session.user.lang,
            session.user.firstName,
            session.user.lastName,
          )
        : "",
      partySize: "",
      telephone: phoneDefaults.telephone,
    },
    resolver: zodResolver(waitlistFormSchema),
  });

  const [countryCode, partySize, telephone] = useWatch({
    control,
    name: ["countryCode", "partySize", "telephone"],
  });

  const { mask, placeholder } = getPhoneFormatting(countryCode);

  const maxPartySize = Math.max(
    ...status.groups.map(({ maxPartySize }) => maxPartySize),
  );

  const unavailable = getWaitlistUnavailable(status);

  const isPushUnavailable = useSyncExternalStore(
    subscribeNotificationPermission,
    () => ["denied", "unsupported"].includes(getNotificationPermission()),
    () => false,
  );

  const openTicket = (ticketId: string) => {
    subscribePush({
      organizationSlug: organization.slug,
      waitlistTicketId: ticketId,
    });

    // cacheComponents 會保留離開的頁面狀態，回到此頁時不能沿用上一位的資料與冪等鍵
    reset();
    setIdempotencyKey(crypto.randomUUID());
    router.push(`/waitlist/${organization.slug}/${ticketId}`);
  };

  const handleFormSubmit = async ({
    countryCode,
    email,
    name,
    partySize,
    telephone,
  }: WaitlistFormValues) => {
    try {
      const ticket = await fetcher<WaitlistTicketResponse>(
        `/api/organizations/${organization.slug}/waitlist/tickets`,
        {
          body: JSON.stringify({
            email: email || undefined,
            name,
            partySize: Number(partySize),
            phoneNumber: parsePhoneNumberWithError(
              telephone,
              countryCode as CountryCode,
            ).number,
          } satisfies CreateWaitlistTicketDto),
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey,
          },
          method: "POST",
        },
      );

      if (tablet) setTabletTicket(ticket);
      else openTicket(ticket.id);
    } catch (error) {
      const code = getWaitlistErrorCode(error);

      if (code === "waitlistQrRequired") {
        setQrRejected(true);
        return;
      }

      const conflictTicketId = (error as WaitlistConflictError).info?.ticketId;

      if (code === "waitlistIdempotencyConflict" && conflictTicketId) {
        if (tablet) {
          setTabletTicket(
            await fetcher<WaitlistTicketResponse>(
              `/api/organizations/${organization.slug}/waitlist/tickets/${conflictTicketId}`,
            ).catch(() => null),
          );
          enqueueSnackbar(getErrorMessage(error), { variant: "info" });
          return;
        }

        openTicket(conflictTicketId);
        enqueueSnackbar(getErrorMessage(error), { variant: "info" });
        return;
      }

      if (code) mutate();

      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  };

  if (tabletTicket)
    return (
      <StyledStack>
        <TabletWaitlistTicket hasRejoined={hasRejoined} ticket={tabletTicket} />
      </StyledStack>
    );

  return (
    <StyledStack>
      {!tablet && (
        <Button
          href={`/reservations/${organization.slug}`}
          startIcon={<EventSeat />}
          variant="outlined"
        >
          {tReservations("label")}
        </Button>
      )}
      {!tablet && hasQrSession && (
        <WaitlistRejoin organizationSlug={organization.slug} />
      )}
      {unavailable && (
        <Alert severity="warning">
          {tWaitlist(`unavailable.${unavailable}`)}
        </Alert>
      )}
      {status.enabled && (
        <Card variant="outlined">
          <StyledCardContent>
            <BoldTypography color="textSecondary" variant="subtitle2">
              {tWaitlist("groups.title")}
            </BoldTypography>
            <Stack divider={<Divider flexItem />} spacing={1.5}>
              {status.groups.map((group) => (
                <GroupRowStack direction="row" key={group.prefix}>
                  <GroupLabelStack>
                    <BoldTypography variant="h6">
                      {tWaitlist("groups.group", { prefix: group.prefix })}
                    </BoldTypography>
                    <PartySizeStack direction="row">
                      <People fontSize="inherit" />
                      <Typography variant="caption">
                        {group.minPartySize === group.maxPartySize
                          ? tWaitlist("groups.single", {
                              count: group.minPartySize,
                            })
                          : tWaitlist("groups.range", {
                              max: group.maxPartySize,
                              min: group.minPartySize,
                            })}
                      </Typography>
                    </PartySizeStack>
                  </GroupLabelStack>
                  <StatTile
                    color="primary"
                    icon={Campaign}
                    label={tWaitlist("groups.current")}
                    value={group.currentTicketNumber || "—"}
                  />
                  <StatTile
                    icon={HourglassTop}
                    label={tWaitlist("groups.waiting")}
                    value={tWaitlist("groups.waitingValue", {
                      count: group.waitingCount,
                    })}
                  />
                  {group.estimatedWaitMinutes !== null && (
                    <StatTile
                      icon={AccessTime}
                      label={tWaitlist("groups.estimate")}
                      value={tWaitlist("groups.estimateValue", {
                        minutes: group.estimatedWaitMinutes,
                      })}
                    />
                  )}
                </GroupRowStack>
              ))}
            </Stack>
          </StyledCardContent>
        </Card>
      )}
      {tablet && canTakeTicket && (
        <TabletRejoin
          onRejoined={(ticket) => {
            setHasRejoined(true);
            setTabletTicket(ticket);
          }}
          organizationSlug={organization.slug}
        />
      )}
      {!unavailable && !canTakeTicket && (
        <Alert icon={<QrCodeScanner />} severity="info">
          {tWaitlist("qrRequired")}
        </Alert>
      )}
      {!unavailable && canTakeTicket && (
        <FormCard onSubmit={handleSubmit(handleFormSubmit)}>
          <StyledCardContent>
            <BoldTypography color="textSecondary" variant="subtitle2">
              {tWaitlist("form.title")}
            </BoldTypography>
            <TextField
              {...register("partySize")}
              error={!!errors.partySize}
              fullWidth
              helperText={errors.partySize?.message}
              label={tWaitlist("form.partySize.label")}
              required
              select
              slotProps={{
                inputLabel: { shrink: true },
                select: {
                  displayEmpty: true,
                  renderValue: (selected) =>
                    selected ? (
                      tWaitlist("form.partySize.value", {
                        count: Number(selected),
                      })
                    ) : (
                      <em>{tWaitlist("form.partySize.placeholder")}</em>
                    ),
                },
              }}
              value={partySize}
            >
              {Array.from(
                { length: maxPartySize },
                (_, index) => index + 1,
              ).map((count) => (
                <MenuItem key={count} value={String(count)}>
                  {tWaitlist("form.partySize.value", { count })}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              autoComplete={tablet ? "off" : "name"}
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
                  autoComplete={tablet ? "off" : "tel"}
                  error={!!errors.telephone}
                  fullWidth
                  helperText={errors.telephone?.message}
                  label={tOrder("checkout.customer.telephone.label")}
                  onChange={(e) =>
                    setValue("telephone", e.target.value, {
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
              autoComplete={tablet ? "off" : "email"}
              error={!!errors.email}
              fullWidth
              helperText={errors.email?.message}
              label={`${tOrder("checkout.customer.email.label")} ${tCommon("optional")}`}
              placeholder={tOrder("checkout.customer.email.placeholder")}
              type="email"
              {...register("email")}
            />
            <Typography color="textSecondary" variant="body2">
              {tWaitlist(
                tablet
                  ? "form.noticeOnTablet"
                  : isPushUnavailable
                    ? "form.noticeWithoutPush"
                    : "form.notice",
              )}
            </Typography>
            <Button
              fullWidth
              loading={isSubmitting}
              onClick={tablet ? undefined : enableAlerts}
              size="large"
              type="submit"
              variant="contained"
            >
              {tWaitlist("form.submit")}
            </Button>
          </StyledCardContent>
        </FormCard>
      )}
    </StyledStack>
  );
};

export default Waitlist;
