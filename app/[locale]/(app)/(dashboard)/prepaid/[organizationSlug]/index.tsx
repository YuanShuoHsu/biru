"use client";

import { useLocale, useTranslations } from "next-intl";

import { StyledCardContent } from "@/components/FormCard";
import PrepaidPlanSummary from "@/components/PrepaidPlanSummary";

import {
  Alert,
  Button,
  Card,
  CardActions,
  Grid,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { PrepaidPlan } from "@/types/prepaidPlans";

import { localize } from "@/utils/locale";

const StyledCard = styled(Card)({
  display: "flex",
  flexDirection: "column",
  height: "100%",
});

const StyledCardActions = styled(CardActions)(({ theme }) => ({
  marginTop: "auto",
  padding: theme.spacing(2),
  paddingTop: 0,
}));

interface PrepaidProps {
  organizationSlug: string;
  plans: PrepaidPlan[];
}

const Prepaid = ({ organizationSlug, plans }: PrepaidProps) => {
  const locale = useLocale();

  const tPrepaid = useTranslations("prepaid");

  if (!plans.length) return <Alert severity="info">{tPrepaid("empty")}</Alert>;

  return (
    <>
      <Typography color="textSecondary" variant="body2">
        {tPrepaid("description")}
      </Typography>
      <Grid container spacing={2}>
        {plans.map((plan) => {
          const buyLabel = tPrepaid("plan.buy", {
            count: plan.paidQuantity + plan.giftQuantity,
          });

          return (
            <Grid key={plan.id} size={{ xs: 12, sm: 6, lg: 4 }}>
              <StyledCard variant="outlined">
                <StyledCardContent>
                  <PrepaidPlanSummary plan={plan} />
                  <Typography color="textSecondary" variant="body2">
                    {tPrepaid("plan.usage")}
                  </Typography>
                </StyledCardContent>
                <StyledCardActions disableSpacing>
                  <Button
                    aria-label={`${buyLabel} ${localize(plan.name, locale)}`}
                    fullWidth
                    href={`/prepaid/${organizationSlug}/${plan.id}`}
                    variant="contained"
                  >
                    {buyLabel}
                  </Button>
                </StyledCardActions>
              </StyledCard>
            </Grid>
          );
        })}
      </Grid>
    </>
  );
};

export default Prepaid;
