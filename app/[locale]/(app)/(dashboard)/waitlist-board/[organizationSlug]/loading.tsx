"use client";

import { Grid, Skeleton, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const GROUP_COUNT = 3;

const StyledStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(2),
}));

const StyledContainerGrid = styled(Grid)(({ theme }) => ({
  [theme.breakpoints.up("sm")]: {
    flex: 1,
  },
}));

const GroupSkeleton = styled(Skeleton)(({ theme }) => ({
  height: "100%",
  minHeight: theme.spacing(21),
}));

const RejoinSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(25),

  [theme.breakpoints.up("sm")]: {
    height: theme.spacing(17),
  },
}));

const WaitlistBoardLoading = () => (
  <StyledStack aria-busy>
    <StyledContainerGrid container spacing={2}>
      {Array.from({ length: GROUP_COUNT }, (_, index) => (
        <Grid key={index} size={{ xs: 12, sm: 6, lg: "grow" }}>
          <GroupSkeleton variant="rounded" />
        </Grid>
      ))}
    </StyledContainerGrid>
    <RejoinSkeleton variant="rounded" />
  </StyledStack>
);

export default WaitlistBoardLoading;
