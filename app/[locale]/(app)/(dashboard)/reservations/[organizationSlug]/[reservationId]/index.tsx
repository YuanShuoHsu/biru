"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { StyledCardContent } from "@/components/FormCard";
import LocationDetails from "@/components/LocationDetails";
import SectionLabel from "@/components/SectionLabel";
import StatTile from "@/components/StatTile";

import { RESERVATION_STATUS_COLORS } from "@/constants/reservations";

import { useReservationFormats } from "@/hooks/useReservationFormats";

import { useRouter } from "@/i18n/navigation";

import { CheckCircleOutlined, People, TableBar } from "@mui/icons-material";
import {
  Alert,
  type AlertProps,
  Button,
  Card,
  Chip,
  DialogContentText,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrganizationResponse } from "@/types/organizations";
import type { ReservationResponse } from "@/types/reservations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const REFRESH_INTERVAL_MS = 60_000;

const MESSAGE_SEVERITIES = {
  booked: "info",
  cancelled: "info",
  noShow: "warning",
  overdue: "warning",
  seated: "success",
  storeClosed: "warning",
} as const satisfies Record<string, AlertProps["severity"]>;

const StyledStack = styled(Stack)(({ theme }) => ({
  alignSelf: "center",
  gap: theme.spacing(2),
  maxWidth: theme.breakpoints.values.sm,
  width: "100%",
}));

const CenterStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
  textAlign: "center",
}));

const TilesStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const MessageStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const NoteTypography = styled(Typography)({
  overflowWrap: "anywhere",
});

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
          <CenterStack>
            <Chip
              color={RESERVATION_STATUS_COLORS[status]}
              label={tReservations(`status.${status}`)}
            />
            <BoldTypography variant="h6">{organization.name}</BoldTypography>
            <BoldTypography color="primary" variant="h2">
              {formatTime(startAt)}
            </BoldTypography>
            <Typography variant="body1">{formatDate(startAt)}</Typography>
            {booked && !overdue && keptAt && (
              <Chip
                color="success"
                icon={<CheckCircleOutlined />}
                label={tReservations("keep.done")}
                variant="outlined"
              />
            )}
          </CenterStack>
          <TilesStack direction="row">
            <StatTile
              icon={People}
              label={tReservations("details.partySize")}
              value={tReservations("partySize", { count: partySize })}
            />
            <StatTile
              icon={TableBar}
              label={tReservations("details.tables")}
              value={formatTables(tableNumbers)}
            />
          </TilesStack>
          {note && (
            <Stack>
              <Typography color="textSecondary" variant="caption">
                {tReservations("form.note.label")}
              </Typography>
              <NoteTypography variant="body2">{note}</NoteTypography>
            </Stack>
          )}
          <Alert severity={MESSAGE_SEVERITIES[message]}>
            <MessageStack>
              <span>{tReservations(`statusMessage.${message}`)}</span>
              {booked && !overdue && (
                <span>
                  {tReservations("details.heldUntil", {
                    time: formatTime(heldUntil),
                  })}
                </span>
              )}
            </MessageStack>
          </Alert>
          {booked && !overdue && !keptAt && (
            <Button
              color="success"
              loading={isKeeping}
              onClick={handleKeep}
              size="large"
              startIcon={<CheckCircleOutlined />}
              variant="contained"
            >
              {tReservations("keep.label")}
            </Button>
          )}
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
          <SectionLabel variant="subtitle2">
            {tReservations("store")}
          </SectionLabel>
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
