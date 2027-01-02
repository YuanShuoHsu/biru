"use client";

import { useTranslations } from "next-intl";

import { Grid, Skeleton, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const PLAN_COUNT = 2;

const PlanSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(39),
}));

const PrepaidLoading = () => {
  const tPrepaid = useTranslations("prepaid");

  return (
    <>
      <Typography color="textSecondary" variant="body2">
        {tPrepaid("description")}
      </Typography>
      <Grid aria-busy container spacing={2}>
        {Array.from({ length: PLAN_COUNT }, (_, index) => (
          <Grid key={index} size={{ xs: 12, sm: 6 }}>
            <PlanSkeleton variant="rounded" />
          </Grid>
        ))}
      </Grid>
    </>
  );
};

export default PrepaidLoading;
