"use client";

import { Grid, Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const GROUP_COUNT = 3;

const GroupSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(30),
}));

const WaitlistBoardLoading = () => (
  <Grid aria-busy container spacing={2}>
    {Array.from({ length: GROUP_COUNT }, (_, index) => (
      <Grid key={index} size={{ xs: 12, sm: 6, lg: "grow" }}>
        <GroupSkeleton variant="rounded" />
      </Grid>
    ))}
  </Grid>
);

export default WaitlistBoardLoading;
