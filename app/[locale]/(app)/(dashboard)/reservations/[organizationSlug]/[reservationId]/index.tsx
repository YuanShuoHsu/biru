"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { Fragment, useState } from "react";
import useSWR from "swr";

import { StyledCardContent } from "@/components/FormCard";
import LocationDetails from "@/components/LocationDetails";

import { RESERVATION_STATUS_COLORS } from "@/constants/reservations";

import { useReservationFormats } from "@/hooks/useReservationFormats";

import { useRouter } from "@/i18n/navigation";

import {
  Alert,
  Button,
  Card,
  Chip,
  DialogContentText,
  Stack,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrganizationResponse } from "@/types/organizations";
import type { ReservationResponse } from "@/types/reservations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const REFRESH_INTERVAL_MS = 60_000;

const StyledStack = styled(Stack)(({ theme }) => ({
  alignSelf: "center",
  gap: theme.spacing(2),
  maxWidth: theme.breakpoints.values.sm,
  width: "100%",
}));

const HeaderStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
  textAlign: "center",
}));

const BoldTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
});

const DetailList = styled("dl")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "auto 1fr",
  columnGap: theme.spacing(2),
  rowGap: theme.spacing(1),
  margin: 0,

  "& dd": {
    margin: 0,
    textAlign: "right",
    overflowWrap: "anywhere",
  },
}));

interface ReservationProps {
  organization: OrganizationResponse;
  reservation: ReservationResponse;
}

const Reservation = ({
  organization,
  reservation: initialReservation,
}: ReservationProps) => {
  const [isKeeping, setIsKeeping] = useState(false);

  const router = useRouter();

  const { setDialog } = useDialogStore((state) => state);

  const { enqueueSnackbar } = useSnackbar();

  const format = useFormatter();
  const now = useNow({ updateInterval: REFRESH_INTERVAL_MS });

  const tReservations = useTranslations("reservations");

  const { formatDate, formatTables, formatTime } = useReservationFormats();

  const reservationUrl = `/api/organizations/${organization.slug}/reservations/${initialReservation.id}`;

  const { data: reservation = initialReservation, mutate } =
    useSWR<ReservationResponse>(reservationUrl, {
      fallbackData: initialReservation,
      refreshInterval: REFRESH_INTERVAL_MS,
    });

  const {
    canCancel,
    canModify,
    cancelPenalty,
    cancelReason,
    heldUntil,
    keptAt,
    note,
    partySize,
    startAt,
    status,
    tableNumbers,
  } = reservation;

  const booked = status === "booked";
  const overdue = booked && new Date(heldUntil) <= now;

  const message =
    cancelReason === "storeClosed"
      ? "storeClosed"
      : overdue
        ? "overdue"
        : status;

  const details = [
    ["date", formatDate(startAt)],
    ["time", formatTime(startAt)],
    ["partySize", tReservations("partySize", { count: partySize })],
    ["tables", formatTables(tableNumbers)],
  ] as const;

  const transition = async (action: "cancel" | "keep") => {
    try {
      const updated = await fetcher<ReservationResponse>(
        `${reservationUrl}/${action}`,
        { method: "POST" },
      );
      await mutate(updated, { revalidate: false });
      router.refresh();

      enqueueSnackbar(tReservations(`${action}.success`), {
        variant: "success",
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      await mutate();
    }
  };

  const handleKeep = async () => {
    setIsKeeping(true);
    await transition("keep");
    setIsKeeping(false);
  };

  const handleCancel = () =>
    setDialog({
      content: (
        <>
          <DialogContentText>
            {tReservations("cancel.confirm")}
          </DialogContentText>
          {cancelPenalty > 0 && (
            <Alert severity="warning">
              {tReservations("cancel.penalty", {
                points: format.number(cancelPenalty),
              })}
            </Alert>
          )}
        </>
      ),
      onConfirm: () => transition("cancel"),
      open: true,
      title: tReservations("cancel.label"),
    });

  return (
    <StyledStack>
      <Card variant="outlined">
        <StyledCardContent>
          <HeaderStack>
            <Chip
              color={RESERVATION_STATUS_COLORS[status]}
              label={tReservations(`status.${status}`)}
            />
            <BoldTypography variant="h5">{organization.name}</BoldTypography>
          </HeaderStack>
          <DetailList>
            {details.map(([key, value]) => (
              <Fragment key={key}>
                <Typography
                  color="textSecondary"
                  component="dt"
                  variant="body2"
                >
                  {tReservations(`details.${key}`)}
                </Typography>
                <BoldTypography component="dd" variant="body1">
                  {value}
                </BoldTypography>
              </Fragment>
            ))}
            {note && (
              <>
                <Typography
                  color="textSecondary"
                  component="dt"
                  variant="body2"
                >
                  {tReservations("form.note.label")}
                </Typography>
                <Typography component="dd" variant="body2">
                  {note}
                </Typography>
              </>
            )}
          </DetailList>
          <Typography align="center" color="textSecondary" variant="body2">
            {tReservations(`statusMessage.${message}`)}
          </Typography>
          {booked && !overdue && (
            <Typography align="center" color="textSecondary" variant="body2">
              {tReservations("details.heldUntil", {
                time: formatTime(heldUntil),
              })}
            </Typography>
          )}
          {booked &&
            !overdue &&
            (keptAt ? (
              <Alert severity="success">{tReservations("keep.done")}</Alert>
            ) : (
              <Button
                loading={isKeeping}
                onClick={handleKeep}
                size="large"
                variant="contained"
              >
                {tReservations("keep.label")}
              </Button>
            ))}
          {canModify ? (
            <Button
              href={`/reservations/${organization.slug}/${reservation.id}/edit`}
              variant="outlined"
            >
              {tReservations("edit.label")}
            </Button>
          ) : (
            booked &&
            !overdue && (
              <Typography align="center" color="textSecondary" variant="body2">
                {tReservations("edit.unavailable")}
              </Typography>
            )
          )}
          {canCancel && (
            <Button color="error" onClick={handleCancel} variant="outlined">
              {tReservations("cancel.label")}
            </Button>
          )}
          {!booked && (
            <Button
              href={`/reservations/${organization.slug}`}
              variant="outlined"
            >
              {tReservations("again")}
            </Button>
          )}
        </StyledCardContent>
      </Card>
      <Card variant="outlined">
        <StyledCardContent>
          <BoldTypography color="textSecondary" variant="subtitle2">
            {tReservations("store")}
          </BoldTypography>
          <LocationDetails
            organization={organization}
            showMap={false}
            showReservation={false}
          />
        </StyledCardContent>
      </Card>
    </StyledStack>
  );
};

export default Reservation;
