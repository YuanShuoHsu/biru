"use client";

import { useTranslations } from "next-intl";

import WaitlistGroups from "@/components/WaitlistGroups";
import WaitlistRejoinGuide from "@/components/WaitlistRejoinGuide";

import { usePublicWaitlistStatus } from "@/hooks/usePublicWaitlistStatus";

import {
  Alert,
  AlertTitle,
  Card,
  CardContent,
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

const StyledCard = styled(Card)(({ theme }) => ({
  [theme.breakpoints.up("md")]: {
    display: "flex",
    flex: 1,
    flexDirection: "column",
  },
}));

const GroupsCardContent = styled(CardContent)(({ theme }) => ({
  [theme.breakpoints.up("md")]: {
    display: "flex",
    flex: 1,
    flexDirection: "column",
    padding: theme.spacing(3),
  },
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
        <StyledCard variant="outlined">
          <GroupsCardContent>
            <WaitlistGroups board groups={status.groups} />
          </GroupsCardContent>
        </StyledCard>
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
