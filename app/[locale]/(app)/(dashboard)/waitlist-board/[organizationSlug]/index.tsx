"use client";

import { useTranslations } from "next-intl";

import WaitlistRejoinGuide from "@/components/WaitlistRejoinGuide";

import { usePublicWaitlistStatus } from "@/hooks/usePublicWaitlistStatus";

import { AccessTime, HourglassTop } from "@mui/icons-material";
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

const StyledContainerGrid = styled(Grid)(({ theme }) => ({
  [theme.breakpoints.up("sm")]: {
    flex: 1,
  },
}));

const StyledCard = styled(Card)({
  display: "flex",
  flexDirection: "column",
  height: "100%",
});

const StyledCardHeader = styled(CardHeader<"div", object, "h2">)(
  ({ theme }) => ({
    backgroundColor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.12)`,

    "& .MuiCardHeader-action": {
      alignSelf: "center",
      margin: 0,
    },
  }),
);

const QueueStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-end",
  gap: theme.spacing(0.5),
}));

const QueueRowStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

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

const CurrentTypography = styled(BoldTypography)(({ theme }) => ({
  [theme.breakpoints.up("lg")]: {
    fontSize: "8rem",
  },
}));

const PreviousStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
  padding: theme.spacing(2),
  textAlign: "center",
}));

const PreviousNumbersStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  justifyContent: "center",
  columnGap: theme.spacing(2),
}));

const GuideCardContent = styled(CardContent)(({ theme }) => ({
  "&:last-child": {
    paddingBottom: theme.spacing(2),
  },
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
                    action={
                      <QueueStack>
                        <QueueRowStack direction="row">
                          <HourglassTop color="action" fontSize="small" />
                          <Typography color="textSecondary" variant="body1">
                            {tWaitlist("groups.waiting")}
                          </Typography>
                          <BoldTypography variant="h5">
                            {tWaitlist("groups.waitingValue", {
                              count: group.waitingCount,
                            })}
                          </BoldTypography>
                        </QueueRowStack>
                        {group.estimatedWaitMinutes !== null && (
                          <QueueRowStack direction="row">
                            <AccessTime color="action" fontSize="small" />
                            <Typography color="textSecondary" variant="body1">
                              {tWaitlist("groups.estimate")}
                            </Typography>
                            <BoldTypography variant="h6">
                              {tWaitlist("groups.estimateValue", {
                                minutes: group.estimatedWaitMinutes,
                              })}
                            </BoldTypography>
                          </QueueRowStack>
                        )}
                      </QueueStack>
                    }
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
                    {current ? (
                      <>
                        <Typography color="textSecondary" variant="subtitle1">
                          {tWaitlist("groups.current")}
                        </Typography>
                        <CurrentTypography color="success" variant="h1">
                          {current}
                        </CurrentTypography>
                      </>
                    ) : (
                      <Typography color="textSecondary" variant="h5">
                        {tWaitlist("board.empty")}
                      </Typography>
                    )}
                  </CalledStack>
                  {!!previous.length && (
                    <>
                      <Divider />
                      <PreviousStack>
                        <Typography color="textSecondary" variant="subtitle1">
                          {tWaitlist("board.called")}
                        </Typography>
                        <PreviousNumbersStack direction="row">
                          {previous.map((ticketNumber) => (
                            <BoldTypography key={ticketNumber} variant="h4">
                              {ticketNumber}
                            </BoldTypography>
                          ))}
                        </PreviousNumbersStack>
                      </PreviousStack>
                    </>
                  )}
                </StyledCard>
              </Grid>
            );
          })}
        </StyledContainerGrid>
      )}
      {(status.enabled || hasQueue) && (
        <Card variant="outlined">
          <GuideCardContent>
            <Typography component="h2" variant="h6">
              {tWaitlist("rejoin.title")}
            </Typography>
            <WaitlistRejoinGuide
              description={tWaitlist("rejoin.keepOnBoard", {
                label: tTablet("rejoin.label"),
              })}
            />
          </GuideCardContent>
        </Card>
      )}
    </StyledStack>
  );
};

export default WaitlistBoard;
