"use client";

import { Grid, Skeleton, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const GROUP_COUNT = 3;

const StyledStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(2),
}));

const StyledContainerGrid = styled(Grid)({
  flex: 1,
});

const GroupSkeleton = styled(Skeleton)(({ theme }) => ({
  height: "100%",
  minHeight: theme.spacing(40),
}));

const RejoinSkeleton = styled(Skeleton)({
  marginInline: "auto",
});

const WaitlistBoardLoading = () => (
  <StyledStack aria-busy>
    <StyledContainerGrid container spacing={2}>
      {Array.from({ length: GROUP_COUNT }, (_, index) => (
        <Grid key={index} size={{ xs: 12, sm: 6, lg: "grow" }}>
          <GroupSkeleton variant="rounded" />
        </Grid>
      ))}
    </StyledContainerGrid>
    <Typography variant="h6">
      <RejoinSkeleton width="50%" />
    </Typography>
  </StyledStack>
);

export default WaitlistBoardLoading;
