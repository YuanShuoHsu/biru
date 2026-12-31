"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { StyledCardContent } from "@/components/FormCard";
import PrepaidPlanSummary from "@/components/PrepaidPlanSummary";
import PrepaidSetSpinner from "@/components/PrepaidSetSpinner";

import { query } from "@/constants/query";

import { Button, Card, CardActions, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { PrepaidPlan } from "@/types/prepaidPlans";

import { getHref } from "@/utils/href";
import { localize } from "@/utils/locale";

const StyledCard = styled(Card)({
  display: "flex",
  flexDirection: "column",
  height: "100%",
});

const StyledCardActions = styled(CardActions)(({ theme }) => ({
  flexDirection: "column",
  gap: theme.spacing(2),
  marginTop: "auto",
  padding: theme.spacing(2),
  paddingTop: 0,
}));

interface PlanCardProps {
  organizationSlug: string;
  plan: PrepaidPlan;
}

const PlanCard = ({ organizationSlug, plan }: PlanCardProps) => {
  const [setQuantity, setSetQuantity] = useState(1);

  const locale = useLocale();

  const tPrepaid = useTranslations("prepaid");

  const buyLabel = tPrepaid("plan.buy", {
    count: (plan.paidQuantity + plan.giftQuantity) * setQuantity,
  });

  return (
    <StyledCard variant="outlined">
      <StyledCardContent>
        <PrepaidPlanSummary plan={plan} setQuantity={setQuantity} />
        <Typography color="textSecondary" variant="body2">
          {tPrepaid("plan.usage")}
        </Typography>
      </StyledCardContent>
      <StyledCardActions disableSpacing>
        {plan.maxSetQuantity > 1 && (
          <PrepaidSetSpinner
            max={plan.maxSetQuantity}
            onChange={setSetQuantity}
            value={setQuantity}
          />
        )}
        <Button
          aria-label={`${buyLabel} ${localize(plan.name, locale)}`}
          fullWidth
          href={getHref(`/prepaid/${organizationSlug}/${plan.id}`, {
            [query.sets]: setQuantity > 1 ? setQuantity : null,
          })}
          variant="contained"
        >
          {buyLabel}
        </Button>
      </StyledCardActions>
    </StyledCard>
  );
};

export default PlanCard;
