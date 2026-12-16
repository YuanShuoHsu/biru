"use client";

import { Grid, Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const STATUS_COUNT = 3;

const ChipSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(25),
  height: theme.spacing(4.5),
  borderRadius: theme.spacing(2.25),
}));

const ColumnSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(16),

  [theme.breakpoints.up("md")]: {
    height: theme.spacing(40),
  },
}));

const OrderBoardLoading = () => (
  <>
    <ChipSkeleton aria-busy variant="rounded" />
    <Grid container spacing={2}>
      {Array.from({ length: STATUS_COUNT }, (_, index) => (
        <Grid key={index} size={{ xs: 12, md: 4 }}>
          <ColumnSkeleton variant="rounded" />
        </Grid>
      ))}
    </Grid>
  </>
);

export default OrderBoardLoading;
