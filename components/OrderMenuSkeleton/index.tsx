"use client";

import { ViewGridSizes } from "@/constants/view";

import { Grid, Skeleton, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const ITEM_COUNT = 6;

const LocationStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const ChipSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(25),
  height: theme.spacing(4.5),
  borderRadius: theme.spacing(2.25),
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
    <LocationStack aria-busy>
      <Skeleton variant="text" width="70%" />
      <Skeleton variant="text" width="40%" />
    </LocationStack>
    <ChipSkeleton variant="rounded" />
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
