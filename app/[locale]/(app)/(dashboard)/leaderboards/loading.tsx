"use client";

import { Skeleton, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const FILTER_COUNT = 2;

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  marginBottom: "auto",
}));

const FilterStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(2),
}));

const FilterSkeleton = styled(Skeleton)(({ theme }) => ({
  width: "100%",
  height: theme.spacing(5),

  [theme.breakpoints.up("sm")]: {
    width: theme.spacing(20),
  },
}));

const TabsSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(6),
}));

const BoardSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(28),
}));

const LeaderboardsLoading = () => (
  <StyledStack aria-busy>
    <TabsSkeleton variant="rounded" />
    <FilterStack direction="row">
      {Array.from({ length: FILTER_COUNT }, (_, index) => (
        <FilterSkeleton key={index} variant="rounded" />
      ))}
    </FilterStack>
    <BoardSkeleton variant="rounded" />
  </StyledStack>
);

export default LeaderboardsLoading;
