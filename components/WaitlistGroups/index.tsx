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

interface BoardProps {
  board?: boolean;
}

const StyledStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "board",
})<BoardProps>(({ board, theme }) => ({
  gap: theme.spacing(1.5),

  ...(board && {
    [theme.breakpoints.up("md")]: {
      flex: 1,
      gap: theme.spacing(3),
    },
  }),
}));

const GroupStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "board",
})<BoardProps>(({ board, theme }) => ({
  gap: theme.spacing(1),

  [theme.breakpoints.up("sm")]: {
    alignItems: "center",
    flexDirection: "row",
  },

  ...(board && {
    [theme.breakpoints.up("md")]: {
      alignItems: "stretch",
      flex: 1,
      flexDirection: "row",
      gap: theme.spacing(3),
    },
  }),
}));

const GroupLabelStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "board",
})<BoardProps>(({ board, theme }) => ({
  flexShrink: 0,
  justifyContent: "center",
  width: theme.spacing(9),

  [theme.breakpoints.down("sm")]: {
    alignItems: "center",
    columnGap: theme.spacing(1),
    flexDirection: "row",
    justifyContent: "flex-start",
    width: "100%",
  },

  ...(board && {
    [theme.breakpoints.up("md")]: {
      width: theme.spacing(18),

      "& .MuiTypography-h6": {
        fontSize: theme.typography.h3.fontSize,
      },

      "& .MuiTypography-caption": {
        fontSize: theme.typography.h5.fontSize,
      },
    },
  }),
}));

const PartySizeStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  color: theme.vars.palette.text.secondary,
  gap: theme.spacing(0.5),
}));

const ContentStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(1),
  minWidth: 0,
}));

const TilesStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "board",
})<BoardProps>(({ board, theme }) => ({
  gap: theme.spacing(1),

  ...(board && {
    [theme.breakpoints.up("md")]: {
      flex: 1,
      gap: theme.spacing(2),
    },
  }),
}));

const CalledTypography = styled(Typography, {
  shouldForwardProp: (prop) => prop !== "board",
})<BoardProps>(({ board, theme }) => ({
  color: theme.vars.palette.text.secondary,
  textAlign: "right",

  "& strong": {
    color: theme.vars.palette.text.primary,
  },

  ...(board && {
    [theme.breakpoints.up("md")]: {
      fontSize: theme.typography.h5.fontSize,
    },
  }),
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

interface WaitlistGroupsProps extends BoardProps {
  groups: WaitlistStatusResponse["groups"];
}

const WaitlistGroups = ({ board, groups }: WaitlistGroupsProps) => {
  const tCommon = useTranslations("common");
  const tWaitlist = useTranslations("waitlist");

  const hasEstimate = groups.some(
    ({ estimatedWaitMinutes }) => estimatedWaitMinutes !== null,
  );

  return (
    <StyledStack board={board} divider={<Divider flexItem />}>
      {groups.map((group) => {
        const [current, ...previous] = group.calledTicketNumbers;

        return (
          <GroupStack board={board} key={group.prefix}>
            <GroupLabelStack board={board}>
              <BoldTypography variant="h6">
                {tWaitlist("groups.group", { prefix: group.prefix })}
              </BoldTypography>
              <PartySizeStack direction="row">
                <People fontSize="inherit" />
                <Typography variant="caption">
                  {group.minPartySize === group.maxPartySize
                    ? tWaitlist("groups.single", { count: group.minPartySize })
                    : tWaitlist("groups.range", {
                        max: group.maxPartySize,
                        min: group.minPartySize,
                      })}
                </Typography>
              </PartySizeStack>
            </GroupLabelStack>
            <ContentStack>
              <TilesStack board={board} direction="row">
                <StatTile
                  color={board ? undefined : "primary"}
                  icon={HourglassTop}
                  label={tWaitlist("groups.waiting")}
                  size={board ? "large" : undefined}
                  value={tWaitlist("groups.waitingValue", {
                    count: group.waitingCount,
                  })}
                />
                {hasEstimate && (
                  <StatTile
                    icon={AccessTime}
                    label={tWaitlist("groups.estimate")}
                    size={board ? "large" : undefined}
                    value={
                      group.estimatedWaitMinutes === null
                        ? "—"
                        : tWaitlist("groups.estimateValue", {
                            minutes: group.estimatedWaitMinutes,
                          })
                    }
                  />
                )}
                <StatTile
                  color={board && current ? "success" : undefined}
                  icon={Campaign}
                  label={tWaitlist("groups.current")}
                  size={board ? "xlarge" : undefined}
                  value={(board ? current : group.currentTicketNumber) || "—"}
                />
              </TilesStack>
              {board && !!previous.length && (
                <CalledTypography board={board} variant="body2">
                  {tWaitlist.rich("board.called", {
                    bold: (chunks) => <strong>{chunks}</strong>,
                    ticketNumbers: previous.join(tCommon("delimiter")),
                  })}
                </CalledTypography>
              )}
            </ContentStack>
          </GroupStack>
        );
      })}
    </StyledStack>
  );
};

export default WaitlistGroups;
