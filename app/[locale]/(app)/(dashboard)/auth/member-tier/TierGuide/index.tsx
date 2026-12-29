"use client";

import { useFormatter, useTranslations } from "next-intl";

import CustomizedAccordions from "@/components/CustomizedAccordions";
import FormCard, {
  StyledCardContent,
  StyledCardHeader,
  StyledListItem,
} from "@/components/FormCard";

import { CardGiftcard, Check, LockOutlined } from "@mui/icons-material";
import {
  Avatar,
  Chip,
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

const TierListItem = styled(StyledListItem)({
  paddingRight: 0,
});

const ReachedAvatar = styled(Avatar)(({ theme }) => ({
  backgroundColor: theme.vars.palette.primary.main,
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

const RulesList = styled(List)(({ theme }) => ({
  paddingInline: theme.spacing(2),
}));

interface TierGuideProps {
  memberTier: MyMemberTier;
}

const TierGuide = ({
  memberTier: { gifts, giftValidDays, tier: currentTier },
}: TierGuideProps) => {
  const format = useFormatter();

  const tAuth = useTranslations("auth");

  const currentIndex = gifts.findIndex(({ tier }) => tier === currentTier);

  return (
    <FormCard>
      <StyledCardHeader
        slotProps={{ subheader: { variant: "body2" } }}
        subheader={tAuth("memberTier.guide.description")}
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("memberTier.guide.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <List aria-label={tAuth("memberTier.guide.label")} disablePadding>
          {gifts.map(({ name, requiredPoints, tier }, index) => (
            <TierListItem
              aria-current={index === currentIndex || undefined}
              disableGutters
              key={tier}
              secondaryAction={
                <Typography color="textSecondary" variant="body2">
                  {tAuth("points.points", {
                    count: requiredPoints,
                    points: format.number(requiredPoints),
                  })}
                </Typography>
              }
            >
              <ListItemAvatar>
                {index <= currentIndex ? (
                  <ReachedAvatar>
                    <Check fontSize="small" />
                  </ReachedAvatar>
                ) : (
                  <Avatar>
                    <LockOutlined fontSize="small" />
                  </Avatar>
                )}
              </ListItemAvatar>
              <StyledListItemText
                primary={
                  <NameStack>
                    {name}
                    {index === currentIndex && (
                      <Chip
                        color="primary"
                        label={tAuth("memberTier.current")}
                        size="small"
                        variant="outlined"
                      />
                    )}
                  </NameStack>
                }
                slotProps={{
                  primary: { component: "div", variant: "subtitle2" },
                }}
              />
            </TierListItem>
          ))}
        </List>
        <List disablePadding>
          <StyledListItem disableGutters disablePadding>
            <ListItemAvatar>
              <ReachedAvatar>
                <CardGiftcard fontSize="small" />
              </ReachedAvatar>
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
            {(["qualification", "retention", "gift"] as const).map((rule) => (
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

export default TierGuide;
