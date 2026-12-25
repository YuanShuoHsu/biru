"use client";

import { Grid, Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const PLAN_COUNT = 2;

const PlanSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(25),
}));

const PrepaidLoading = () => (
  <Grid aria-busy container spacing={2}>
    {Array.from({ length: PLAN_COUNT }, (_, index) => (
      <Grid key={index} size={{ xs: 12, sm: 6, lg: 4 }}>
        <PlanSkeleton variant="rounded" />
      </Grid>
    ))}
  </Grid>
);

export default PrepaidLoading;
