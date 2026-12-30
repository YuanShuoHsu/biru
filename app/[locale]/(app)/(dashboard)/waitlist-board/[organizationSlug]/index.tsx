"use client";

import { useTranslations } from "next-intl";

import StatTile from "@/components/StatTile";

import { usePublicWaitlistStatus } from "@/hooks/usePublicWaitlistStatus";

import { HourglassTop } from "@mui/icons-material";
import {
  Alert,
  AlertTitle,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Grid,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";
import type { WaitlistStatusResponse } from "@/types/waitlist";

import { formatOpeningHoursForDisplay } from "@/utils/openingHours";
import { getWaitlistUnavailable } from "@/utils/waitlist";

const StyledStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(2),
}));

const StyledContainerGrid = styled(Grid)({
  flex: 1,
});

const StyledCard = styled(Card)({
  display: "flex",
  flexDirection: "column",
  height: "100%",
});

const StyledCardHeader = styled(CardHeader<"div", object, "h2">)(
  ({ theme }) => ({
    backgroundColor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.12)`,
  }),
);

const CalledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flex: 1,
  gap: theme.spacing(1),
  justifyContent: "center",
  padding: theme.spacing(3, 2),
  textAlign: "center",
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
  lineHeight: 1.1,
});

const PreviousStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  justifyContent: "center",
  columnGap: theme.spacing(2),
}));

interface WaitlistBoardProps {
  organization: OrganizationResponse;
  status: WaitlistStatusResponse;
}

const WaitlistBoard = ({
  organization,
  status: initialStatus,
}: WaitlistBoardProps) => {
  const tCommon = useTranslations("common");
  const tTablet = useTranslations("tablet");
  const tWaitlist = useTranslations("waitlist");

  const { status } = usePublicWaitlistStatus(organization, initialStatus);

  const [specialDay] = status.specialHours;
  const isClosedDay = specialDay?.openingHours === null;
  const unavailable = getWaitlistUnavailable(status);
  const hasQueue = status.groups.some(
    ({ calledTicketNumbers, waitingCount }) =>
      calledTicketNumbers.length > 0 || waitingCount > 0,
  );

  return (
    <StyledStack>
      {specialDay && (
        <Alert severity={isClosedDay ? "warning" : "info"}>
          <AlertTitle>
            {tWaitlist(
              isClosedDay
                ? "board.specialDay.closed"
                : "board.specialDay.hours",
            )}
          </AlertTitle>
          {specialDay.openingHours &&
            formatOpeningHoursForDisplay(specialDay.openingHours, {
              formatDay: (day) => tCommon(`location.openingHours.${day}`),
              formatNextDayTime: (time) =>
                tCommon("location.openingHours.nextDayTime", { time }),
              allDayLabel: tCommon("location.openingHours.allDay"),
              rangeSeparator: tCommon("location.openingHours.rangeSeparator"),
              delimiter: tCommon("delimiter"),
            }).map((line) => (
              <Typography key={line} variant="body2">
                {line}
              </Typography>
            ))}
          {specialDay.note}
        </Alert>
      )}
      {unavailable === "disabled" && hasQueue ? (
        <Alert severity="info">{tWaitlist("board.disabledWithQueue")}</Alert>
      ) : (
        unavailable &&
        !(isClosedDay && unavailable === "closed") && (
          <Alert severity="warning">
            {tWaitlist(`unavailable.${unavailable}`)}
          </Alert>
        )
      )}
      {(status.enabled || hasQueue) && (
        <StyledContainerGrid container spacing={2}>
          {status.groups.map((group) => {
            const [current, ...previous] = group.calledTicketNumbers;

            return (
              <Grid key={group.prefix} size={{ xs: 12, sm: 6, lg: "grow" }}>
                <StyledCard variant="outlined">
                  <StyledCardHeader
                    slotProps={{ title: { component: "h2", variant: "h5" } }}
                    subheader={
                      group.minPartySize === group.maxPartySize
                        ? tWaitlist("groups.single", {
                            count: group.minPartySize,
                          })
                        : tWaitlist("groups.range", {
                            max: group.maxPartySize,
                            min: group.minPartySize,
                          })
                    }
                    title={tWaitlist("groups.group", { prefix: group.prefix })}
                  />
                  <Divider />
                  <CalledStack>
                    <Typography color="textSecondary" variant="subtitle1">
                      {tWaitlist("board.calling")}
                    </Typography>
                    {current ? (
                      <BoldTypography color="success" variant="h1">
                        {current}
                      </BoldTypography>
                    ) : (
                      <Typography color="textSecondary" variant="h5">
                        {tWaitlist("board.empty")}
                      </Typography>
                    )}
                    {!!previous.length && (
                      <PreviousStack direction="row">
                        {previous.map((ticketNumber) => (
                          <BoldTypography
                            color="textSecondary"
                            key={ticketNumber}
                            variant="h4"
                          >
                            {ticketNumber}
                          </BoldTypography>
                        ))}
                      </PreviousStack>
                    )}
                  </CalledStack>
                  <Divider />
                  <CardContent>
                    <StatTile
                      icon={HourglassTop}
                      label={tWaitlist("groups.waiting")}
                      value={tWaitlist("groups.waitingValue", {
                        count: group.waitingCount,
                      })}
                    />
                  </CardContent>
                </StyledCard>
              </Grid>
            );
          })}
        </StyledContainerGrid>
      )}
      {(status.enabled || hasQueue) && (
        <Stack>
          <Typography align="center" color="textSecondary" variant="h6">
            {tWaitlist("board.rejoin", { label: tTablet("rejoin.label") })}
          </Typography>
          <Typography align="center" color="textSecondary" variant="h6">
            {tWaitlist("board.rejoinExpired")}
          </Typography>
        </Stack>
      )}
    </StyledStack>
  );
};

export default WaitlistBoard;
