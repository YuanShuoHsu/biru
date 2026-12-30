"use client";

import { useFormatter, useTranslations } from "next-intl";

import TierProgress from "./TierProgress";

import FormCard, {
  StyledCardContent,
  StyledCardHeader,
  StyledListItem,
} from "@/components/FormCard";

import { WorkspacePremium } from "@mui/icons-material";
import {
  Avatar,
  Chip,
  List,
  ListItemAvatar,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyMemberTier } from "@/types/points";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  width: theme.spacing(7),
  height: theme.spacing(7),
  backgroundColor: theme.vars.palette.primary.main,
}));

const StyledListItemAvatar = styled(ListItemAvatar)(({ theme }) => ({
  marginRight: theme.spacing(1),
}));

const StyledListItemText = styled(ListItemText)({
  "& .MuiListItemText-primary": {
    fontWeight: "bold",
  },
});

const NameStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface MemberTierProps {
  memberTier: MyMemberTier;
}

const MemberTier = ({ memberTier }: MemberTierProps) => {
  const format = useFormatter();

  const tAuth = useTranslations("auth");

  const {
    expiresAt,
    gifts,
    name,
    nextTierName,
    pointsToNextTier,
    pointsToRetain,
    qualifyingPoints,
    tier,
  } = memberTier;

  const retention =
    pointsToRetain === null
      ? null
      : pointsToRetain === 0
        ? tAuth("memberTier.retained")
        : tAuth("memberTier.toRetain", {
            count: pointsToRetain,
            points: format.number(pointsToRetain),
          });

  const retentionPoints =
    gifts.find((gift) => gift.tier === tier)?.requiredPoints ?? 0;

  return (
    <FormCard>
      <StyledCardHeader
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("memberTier.current")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <List disablePadding>
          <StyledListItem disableGutters disablePadding>
            <StyledListItemAvatar>
              <StyledAvatar>
                <WorkspacePremium fontSize="large" />
              </StyledAvatar>
            </StyledListItemAvatar>
            <StyledListItemText
              primary={
                <NameStack>
                  {name}
                  {!nextTierName && (
                    <Chip
                      color="primary"
                      label={tAuth("memberTier.highest")}
                      size="small"
                      variant="outlined"
                    />
                  )}
                </NameStack>
              }
              secondary={
                expiresAt &&
                tAuth("points.validUntil", {
                  date: format.dateTime(new Date(expiresAt), "date"),
                })
              }
              slotProps={{
                primary: { color: "primary", component: "div", variant: "h5" },
              }}
            />
          </StyledListItem>
        </List>
        {nextTierName && pointsToNextTier !== null ? (
          <>
            <TierProgress
              label={tAuth("memberTier.toNextTier", {
                count: pointsToNextTier,
                points: format.number(pointsToNextTier),
                tier: nextTierName,
              })}
              max={qualifyingPoints + pointsToNextTier}
              period={tAuth("memberTier.period.qualifying")}
              value={qualifyingPoints}
            />
            {retention && (
              <Typography color="textSecondary" variant="body2">
                {retention}
              </Typography>
            )}
          </>
        ) : (
          retention && (
            <TierProgress
              label={retention}
              max={retentionPoints}
              period={
                pointsToRetain ? tAuth("memberTier.period.retention") : null
              }
              value={retentionPoints - (pointsToRetain ?? 0)}
            />
          )
        )}
      </StyledCardContent>
    </FormCard>
  );
};

export default MemberTier;
