"use client";

import { useNow, useTranslations } from "next-intl";

import { StyledCardContent } from "@/components/FormCard";
import ReservationForm from "@/components/ReservationForm";
import type { ReservationChoice } from "@/components/ReservationForm/definitions";

import {
  MAX_UPCOMING_RESERVATIONS,
  RESERVATION_STATUS_COLORS,
} from "@/constants/reservations";

import { useReservationFormats } from "@/hooks/useReservationFormats";
import { useSession } from "@/hooks/useSession";

import {
  Alert,
  Card,
  Chip,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";
import type {
  MyReservationsResponse,
  ReservationDatesResponse,
} from "@/types/reservations";

const REFRESH_INTERVAL_MS = 60_000;

const RULES = [
  "hold",
  "group",
  "solo",
  "modify",
  "noShow",
  "suspension",
] as const;

const StyledStack = styled(Stack)(({ theme }) => ({
  alignSelf: "center",
  gap: theme.spacing(2),
  maxWidth: theme.breakpoints.values.sm,
  width: "100%",
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const RuleList = styled("ul")(({ theme }) => ({
  listStyle: "disc",
  margin: 0,
  paddingLeft: theme.spacing(2.5),
  ...theme.typography.body2,
  color: theme.vars.palette.text.secondary,

  "& li + li": {
    marginTop: theme.spacing(1),
  },
}));

interface ReservationsProps {
  choice: Partial<ReservationChoice>;
  dates: ReservationDatesResponse;
  mine: MyReservationsResponse | null;
  organization: OrganizationResponse;
}

const Reservations = ({
  choice,
  dates,
  mine,
  organization,
}: ReservationsProps) => {
  const session = useSession();

  const now = useNow({ updateInterval: REFRESH_INTERVAL_MS });

  const tCommon = useTranslations("common");
  const tReservations = useTranslations("reservations");

  const { formatDate, formatTables, formatTime } = useReservationFormats();

  const upcoming = mine?.upcoming ?? [];
  const atLimit =
    upcoming.filter(
      ({ startAt, status }) => status === "booked" && new Date(startAt) > now,
    ).length >= MAX_UPCOMING_RESERVATIONS;
  const open = dates.dates.length > 0 && dates.maxPartySize > 0;

  return (
    <StyledStack>
      {!!upcoming.length && (
        <Card variant="outlined">
          <StyledCardContent>
            <BoldTypography color="textSecondary" variant="subtitle2">
              {tReservations("mine")}
            </BoldTypography>
            <List disablePadding>
              {upcoming.map(
                ({
                  id,
                  organization,
                  partySize,
                  startAt,
                  status,
                  tableNumbers,
                }) => (
                  <ListItemButton
                    href={`/reservations/${organization.slug}/${id}`}
                    key={id}
                  >
                    <ListItemText
                      primary={`${formatDate(startAt)} ${formatTime(startAt)}`}
                      secondary={[
                        organization.name,
                        tReservations("partySize", { count: partySize }),
                        formatTables(tableNumbers),
                      ].join(tCommon("middleDot"))}
                    />
                    <Chip
                      color={RESERVATION_STATUS_COLORS[status]}
                      label={tReservations(`status.${status}`)}
                      size="small"
                      variant="outlined"
                    />
                  </ListItemButton>
                ),
              )}
            </List>
          </StyledCardContent>
        </Card>
      )}
      {mine?.suspendedUntil ? (
        <Alert severity="warning">
          {tReservations("suspended", {
            date: formatDate(mine.suspendedUntil),
          })}
        </Alert>
      ) : !open ? (
        <Alert severity="info">{tReservations("closed")}</Alert>
      ) : atLimit ? (
        <Alert severity="info">{tReservations("limit")}</Alert>
      ) : (
        <ReservationForm
          choice={choice}
          dates={dates}
          key={session?.user.id}
          organization={organization}
        />
      )}
      {open && (
        <Card variant="outlined">
          <StyledCardContent>
            <BoldTypography color="textSecondary" variant="subtitle2">
              {tReservations("rules.title")}
            </BoldTypography>
            <RuleList>
              {RULES.map((rule) => (
                <li key={rule}>{tReservations(`rules.${rule}`)}</li>
              ))}
            </RuleList>
          </StyledCardContent>
        </Card>
      )}
    </StyledStack>
  );
};

export default Reservations;
