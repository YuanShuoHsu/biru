"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";

import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { WorkspacePremium } from "@mui/icons-material";
import {
  Avatar,
  LinearProgress,
  List,
  ListItem,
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
  backgroundColor: theme.vars.palette.primary.main,
}));

const StyledListItemText = styled(ListItemText)({
  "& .MuiListItemText-primary": {
    fontWeight: "bold",
  },
});

const StyledProgressStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const StyledLinearProgress = styled(LinearProgress)(({ theme }) => ({
  height: theme.spacing(1),
  borderRadius: theme.shape.borderRadius,
}));

interface MemberTierProps {
  memberTier: MyMemberTier;
}

const MemberTier = ({ memberTier }: MemberTierProps) => {
  const format = useFormatter();

  const giftId = useId();
  const qualifyingPointsId = useId();

  const tAuth = useTranslations("auth");

  const {
    expiresAt,
    gifts,
    giftValidDays,
    name,
    nextTierName,
    pointsToNextTier,
    pointsToRetain,
    qualifyingPoints,
  } = memberTier;

  return (
    <FormCard>
      <StyledCardHeader
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("points.tier.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <List disablePadding>
          <ListItem disableGutters>
            <ListItemAvatar>
              <StyledAvatar>
                <WorkspacePremium fontSize="small" />
              </StyledAvatar>
            </ListItemAvatar>
            <StyledListItemText
              primary={name}
              secondary={
                expiresAt &&
                tAuth("points.validUntil", {
                  date: format.dateTime(new Date(expiresAt), "date"),
                })
              }
              slotProps={{ primary: { color: "primary", variant: "h6" } }}
            />
          </ListItem>
        </List>
        <StyledProgressStack>
          <Typography id={qualifyingPointsId} variant="body2">
            {tAuth("points.tier.qualifyingPoints", {
              count: qualifyingPoints,
              points: format.number(qualifyingPoints),
            })}
          </Typography>
          {pointsToNextTier === null ? (
            <Typography color="textSecondary" variant="body2">
              {tAuth("points.tier.highest")}
            </Typography>
          ) : (
            <>
              <StyledLinearProgress
                aria-labelledby={qualifyingPointsId}
                value={
                  (qualifyingPoints / (qualifyingPoints + pointsToNextTier)) *
                  100
                }
                variant="determinate"
              />
              <Typography color="textSecondary" variant="body2">
                {tAuth("points.tier.toNextTier", {
                  count: pointsToNextTier,
                  points: format.number(pointsToNextTier),
                  tier: nextTierName ?? "",
                })}
              </Typography>
            </>
          )}
        </StyledProgressStack>
        {pointsToRetain !== null && (
          <Typography variant="body2">
            {pointsToRetain > 0
              ? tAuth("points.tier.toRetain", {
                  count: pointsToRetain,
                  points: format.number(pointsToRetain),
                })
              : tAuth("points.tier.retained")}
          </Typography>
        )}
        <Typography color="textSecondary" variant="caption">
          {tAuth("points.tier.rules")}
        </Typography>
        <div>
          <Typography id={giftId} variant="subtitle2">
            {tAuth("points.tier.gift.label")}
          </Typography>
          <Typography variant="body2">
            {tAuth("points.tier.gift.description", { days: giftValidDays })}
          </Typography>
          <List aria-labelledby={giftId} dense disablePadding>
            {gifts.map(({ name, requiredPoints, tier }) => (
              <ListItem disableGutters key={tier}>
                <ListItemText
                  primary={name}
                  secondary={tAuth("points.tier.gift.requiredPoints", {
                    count: requiredPoints,
                    points: format.number(requiredPoints),
                  })}
                />
              </ListItem>
            ))}
          </List>
          <Typography color="textSecondary" variant="caption">
            {tAuth("points.tier.gift.rules")}
          </Typography>
        </div>
      </StyledCardContent>
    </FormCard>
  );
};

export default MemberTier;
