// https://mui.com/material-ui/react-stepper/#VerticalLinearStepper.tsx

"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";

import TierProgress from "./TierProgress";

import CustomizedAccordions from "@/components/CustomizedAccordions";
import FormCard, {
  StyledCardContent,
  StyledCardHeader,
  StyledListItem,
} from "@/components/FormCard";
import { RankListItem } from "@/components/LeaderboardList";

import {
  AddShoppingCart,
  CardGiftcard,
  CheckCircle,
  Schedule,
  Stars,
  WorkspacePremium,
} from "@mui/icons-material";
import {
  Avatar,
  Chip,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
  Step,
  StepContent,
  StepLabel,
  Stepper,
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

const ChipStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const RulesList = styled(List)(({ theme }) => ({
  paddingInline: theme.spacing(2),
}));

interface MemberTierProps {
  memberTier: MyMemberTier;
}

const MemberTier = ({ memberTier }: MemberTierProps) => {
  const format = useFormatter();

  const progressId = useId();

  const tAuth = useTranslations("auth");

  const {
    expiresAt,
    gifts,
    giftValidDays,
    name,
    nextTier,
    pointsToNextTier,
    pointsToRetain,
    qualifyingPoints,
    tier,
  } = memberTier;

  const activeStep = nextTier
    ? gifts.findIndex((gift) => gift.tier === nextTier)
    : gifts.length;
  const retainPoints =
    gifts.find((gift) => gift.tier === tier)?.requiredPoints ?? 0;

  const formatPoints = (points: number) =>
    tAuth("points.points", { count: points, points: format.number(points) });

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
          <StyledListItem disableGutters>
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
          </StyledListItem>
          <RankListItem
            disableGutters
            secondaryAction={
              <StyledTypography color="primary" variant="subtitle1">
                {formatPoints(qualifyingPoints)}
              </StyledTypography>
            }
          >
            <ListItemAvatar>
              <StyledAvatar>
                <Stars fontSize="small" />
              </StyledAvatar>
            </ListItemAvatar>
            <StyledListItemText
              primary={tAuth("points.tier.qualifyingPoints")}
              slotProps={{ primary: { variant: "subtitle2" } }}
            />
          </RankListItem>
        </List>
        {(!nextTier || pointsToRetain === 0) && (
          <ChipStack direction="row">
            {!nextTier && (
              <Chip
                color="primary"
                icon={<WorkspacePremium />}
                label={tAuth("points.tier.highest")}
                size="small"
                variant="outlined"
              />
            )}
            {pointsToRetain === 0 && (
              <Chip
                color="success"
                icon={<CheckCircle />}
                label={tAuth("points.tier.retained")}
                size="small"
                variant="outlined"
              />
            )}
          </ChipStack>
        )}
        {!!pointsToRetain && (
          <TierProgress
            label={tAuth("points.tier.toRetain", {
              count: pointsToRetain,
              points: format.number(pointsToRetain),
            })}
            remaining={pointsToRetain}
            value={retainPoints - pointsToRetain}
          />
        )}
        <div>
          <Typography gutterBottom id={progressId} variant="subtitle2">
            {tAuth("points.tier.progress")}
          </Typography>
          <Stepper
            activeStep={activeStep}
            aria-labelledby={progressId}
            orientation="vertical"
          >
            {gifts.map(({ name, requiredPoints, tier }) => (
              <Step key={tier}>
                <StepLabel
                  optional={
                    <Typography color="textSecondary" variant="caption">
                      {formatPoints(requiredPoints)}
                    </Typography>
                  }
                >
                  {name}
                </StepLabel>
                <StepContent>
                  {pointsToNextTier !== null && (
                    <TierProgress
                      label={tAuth("points.tier.toNextTier", {
                        count: pointsToNextTier,
                        points: format.number(pointsToNextTier),
                      })}
                      remaining={pointsToNextTier}
                      value={qualifyingPoints}
                    />
                  )}
                </StepContent>
              </Step>
            ))}
          </Stepper>
        </div>
        <List disablePadding>
          <StyledListItem disableGutters>
            <ListItemAvatar>
              <StyledAvatar>
                <CardGiftcard fontSize="small" />
              </StyledAvatar>
            </ListItemAvatar>
            <StyledListItemText
              primary={tAuth("points.tier.gift.label")}
              secondary={tAuth("points.tier.gift.description")}
              slotProps={{ primary: { variant: "subtitle2" } }}
            />
          </StyledListItem>
        </List>
        <ChipStack direction="row">
          <Chip
            icon={<Schedule />}
            label={tAuth("points.tier.gift.validDays", { days: giftValidDays })}
            size="small"
            variant="outlined"
          />
          <Chip
            icon={<AddShoppingCart />}
            label={tAuth("points.tier.gift.extraCharge")}
            size="small"
            variant="outlined"
          />
        </ChipStack>
        <CustomizedAccordions
          summary={
            <Typography component="span" variant="subtitle2">
              {tAuth("points.tier.rules.label")}
            </Typography>
          }
        >
          <RulesList dense>
            {(["qualification", "gift"] as const).map((rule) => (
              <ListItem disableGutters key={rule}>
                <ListItemText primary={tAuth(`points.tier.rules.${rule}`)} />
              </ListItem>
            ))}
          </RulesList>
        </CustomizedAccordions>
      </StyledCardContent>
    </FormCard>
  );
};

export default MemberTier;
