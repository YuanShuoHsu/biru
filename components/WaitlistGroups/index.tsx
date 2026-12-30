"use client";

import { useTranslations } from "next-intl";

import StatTile from "@/components/StatTile";

import {
  AccessTime,
  Campaign,
  HourglassTop,
  People,
} from "@mui/icons-material";
import { Divider, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { WaitlistStatusResponse } from "@/types/waitlist";

const OTHER_CALLED_TICKET_LIMIT = 3;

const ContainerStack = styled(Stack)({
  containerType: "inline-size",
  flex: 1,
});

// https://mui.com/material-ui/customization/container-queries/
const StyledStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(1.5),

  [theme.containerQueries.up("md")]: {
    "& .MuiTypography-caption, & .MuiTypography-body2": {
      fontSize: theme.typography.h6.fontSize,
      lineHeight: theme.typography.h5.lineHeight,
    },

    "& .MuiTypography-h5": {
      fontSize: "3.75rem",
    },

    "& .MuiTypography-h6": {
      fontSize: theme.typography.h4.fontSize,
    },
  },
}));

const GroupStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(1),
}));

const GroupLabelStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

const PartySizeStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  color: theme.vars.palette.text.secondary,
  gap: theme.spacing(0.5),
}));

const TilesStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(1),
}));

const CalledTypography = styled(Typography)(({ theme }) => ({
  color: theme.vars.palette.text.secondary,
  textAlign: "right",

  "& strong": {
    color: theme.vars.palette.text.primary,
  },
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

interface WaitlistGroupsProps {
  groups: WaitlistStatusResponse["groups"];
}

const WaitlistGroups = ({ groups }: WaitlistGroupsProps) => {
  const tCommon = useTranslations("common");
  const tWaitlist = useTranslations("waitlist");

  return (
    <ContainerStack>
      <StyledStack divider={<Divider flexItem />}>
        {groups.map((group) => {
          const otherCalledTicketNumbers = group.calledTicketNumbers
            .filter(
              (ticketNumber) => ticketNumber !== group.currentTicketNumber,
            )
            .slice(0, OTHER_CALLED_TICKET_LIMIT);

          return (
            <GroupStack key={group.prefix}>
              <GroupLabelStack direction="row">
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
              <TilesStack direction="row">
                <StatTile
                  icon={HourglassTop}
                  label={tWaitlist("groups.waiting")}
                  value={tWaitlist("groups.waitingValue", {
                    count: group.waitingCount,
                  })}
                />
                <StatTile
                  icon={AccessTime}
                  label={tWaitlist("groups.estimate")}
                  value={
                    group.estimatedWaitMinutes === null
                      ? "—"
                      : tWaitlist("groups.estimateValue", {
                          minutes: group.estimatedWaitMinutes,
                        })
                  }
                />
                <StatTile
                  highlighted={!!group.currentTicketNumber}
                  icon={Campaign}
                  label={tWaitlist("groups.current")}
                  value={group.currentTicketNumber || "—"}
                />
              </TilesStack>
              {!!otherCalledTicketNumbers.length && (
                <CalledTypography variant="body2">
                  {tWaitlist.rich("groups.called", {
                    bold: (chunks) => <strong>{chunks}</strong>,
                    ticketNumbers: otherCalledTicketNumbers.join(
                      tCommon("delimiter"),
                    ),
                  })}
                </CalledTypography>
              )}
            </GroupStack>
          );
        })}
      </StyledStack>
    </ContainerStack>
  );
};

export default WaitlistGroups;
