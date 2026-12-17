"use client";

import { Skeleton, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignSelf: "center",
  gap: theme.spacing(2),
  maxWidth: theme.breakpoints.values.sm,
  width: "100%",
}));

const TileStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const TileSkeleton = styled(Skeleton)(({ theme }) => ({
  flex: 1,
  height: theme.spacing(10),
}));

const CardSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(50),
}));

const WaitlistSkeleton = () => (
  <StyledStack aria-busy>
    <TileStack direction="row">
      <TileSkeleton variant="rounded" />
      <TileSkeleton variant="rounded" />
    </TileStack>
    <CardSkeleton variant="rounded" />
  </StyledStack>
);

export default WaitlistSkeleton;
