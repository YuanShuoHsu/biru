"use client";

import { useTranslations } from "next-intl";

import PlanCard from "./PlanCard";

import PrepaidPausedAlert from "@/components/PrepaidPausedAlert";

import { Alert, Grid, Typography } from "@mui/material";

import type { PrepaidPlan } from "@/types/prepaidPlans";

interface PrepaidProps {
  pausedUntil: string | null;
  plans: PrepaidPlan[];
}

const Prepaid = ({ pausedUntil, plans }: PrepaidProps) => {
  const tPrepaid = useTranslations("prepaid");

  if (!plans.length) return <Alert severity="info">{tPrepaid("empty")}</Alert>;

  return (
    <>
      <Typography color="textSecondary" variant="body2">
        {tPrepaid("description")}
      </Typography>
      {pausedUntil && <PrepaidPausedAlert pausedUntil={pausedUntil} />}
      <Grid container spacing={2}>
        {plans.map((plan) => (
          <Grid key={plan.id} size={{ xs: 12, sm: 6 }}>
            <PlanCard isPaused={!!pausedUntil} plan={plan} />
          </Grid>
        ))}
      </Grid>
    </>
  );
};

export default Prepaid;
