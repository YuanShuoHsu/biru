// https://mui.com/material-ui/react-stepper/#HorizontalLinearAlternativeLabelStepper.tsx

"use client";

import { useFormatter, useTranslations } from "next-intl";

import TierProgress from "./TierProgress";

import CustomizedAccordions from "@/components/CustomizedAccordions";
import FormCard, {
  StyledCardContent,
  StyledCardHeader,
  StyledListItem,
} from "@/components/FormCard";

import { CardGiftcard, WorkspacePremium } from "@mui/icons-material";
import {
  Avatar,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Step,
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

const RulesList = styled(List)(({ theme }) => ({
  paddingInline: theme.spacing(2),
}));

interface MemberTierProps {
  memberTier: MyMemberTier;
}

const MemberTier = ({ memberTier }: MemberTierProps) => {
  const format = useFormatter();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");

  const { expiresAt, gifts, giftValidDays, name, nextTier, pointsToRetain } =
    memberTier;

  const activeStep = nextTier
    ? gifts.findIndex((gift) => gift.tier === nextTier)
    : gifts.length;

  return (
    <FormCard>
      <StyledCardHeader
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("memberTier.label")}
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
              secondary={[
                expiresAt &&
                  tAuth("points.validUntil", {
                    date: format.dateTime(new Date(expiresAt), "date"),
                  }),
                pointsToRetain === 0 && tAuth("memberTier.retained"),
                !!pointsToRetain &&
                  tAuth("memberTier.toRetain", {
                    count: pointsToRetain,
                    points: format.number(pointsToRetain),
                  }),
              ]
                .filter(Boolean)
                .join(tCommon("middleDot"))}
              slotProps={{ primary: { color: "primary", variant: "h6" } }}
            />
          </StyledListItem>
        </List>
        <Stepper
          activeStep={activeStep}
          alternativeLabel
          aria-label={tAuth("memberTier.progress")}
        >
          {gifts.map(({ name, requiredPoints, tier }) => (
            <Step key={tier}>
              <StepLabel
                optional={
                  <Typography
                    align="center"
                    color="textSecondary"
                    component="div"
                    variant="caption"
                  >
                    {tAuth("points.points", {
                      count: requiredPoints,
                      points: format.number(requiredPoints),
                    })}
                  </Typography>
                }
              >
                {name}
              </StepLabel>
            </Step>
          ))}
        </Stepper>
        <TierProgress memberTier={memberTier} />
        <List disablePadding>
          <StyledListItem disableGutters>
            <ListItemAvatar>
              <StyledAvatar>
                <CardGiftcard fontSize="small" />
              </StyledAvatar>
            </ListItemAvatar>
            <StyledListItemText
              primary={tAuth("memberTier.gift.label")}
              secondary={tAuth("memberTier.gift.description", {
                days: giftValidDays,
              })}
              slotProps={{ primary: { variant: "subtitle2" } }}
            />
          </StyledListItem>
        </List>
        <CustomizedAccordions
          summary={
            <Typography component="span" variant="subtitle2">
              {tAuth("memberTier.rules.label")}
            </Typography>
          }
        >
          <RulesList dense>
            {(["qualification", "gift"] as const).map((rule) => (
              <ListItem disableGutters key={rule}>
                <ListItemText primary={tAuth(`memberTier.rules.${rule}`)} />
              </ListItem>
            ))}
          </RulesList>
        </CustomizedAccordions>
      </StyledCardContent>
    </FormCard>
  );
};

export default MemberTier;
