"use client";

import { ViewGridSizes } from "@/constants/view";

import { Grid, Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const ITEM_COUNT = 6;

const ChipSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(25),
  height: theme.spacing(4.5),
  borderRadius: theme.spacing(2.25),
}));

const SharedCartSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(4),

  [theme.breakpoints.up("sm")]: {
    width: theme.spacing(14),
  },
}));

const HeaderSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(15),

  [theme.breakpoints.up("sm")]: {
    height: theme.spacing(9),
  },
}));

const ItemSkeleton = styled(Skeleton)({
  height: "auto",
  aspectRatio: "4/5",
});

const OrderMenuSkeleton = () => (
  <>
    <ChipSkeleton aria-busy variant="rounded" />
    <SharedCartSkeleton variant="rounded" />
    <HeaderSkeleton variant="rounded" />
    <Grid container spacing={2}>
      {Array.from({ length: ITEM_COUNT }, (_, index) => (
        <Grid key={index} size={ViewGridSizes.module}>
          <ItemSkeleton variant="rounded" />
        </Grid>
      ))}
    </Grid>
  </>
);

export default OrderMenuSkeleton;
