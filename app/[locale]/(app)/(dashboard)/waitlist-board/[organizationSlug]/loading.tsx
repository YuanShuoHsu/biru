"use client";

import { Skeleton, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(2),
}));

const GroupsSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(59),

  [theme.breakpoints.up("sm")]: {
    height: theme.spacing(44),
  },

  [theme.breakpoints.up("md")]: {
    flex: 1,
    minHeight: theme.spacing(70),
  },
}));

const RejoinSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(25),

  [theme.breakpoints.up("sm")]: {
    height: theme.spacing(17),
  },
}));

const WaitlistBoardLoading = () => (
  <StyledStack aria-busy>
    <GroupsSkeleton variant="rounded" />
    <RejoinSkeleton variant="rounded" />
  </StyledStack>
);

export default WaitlistBoardLoading;
