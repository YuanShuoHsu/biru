"use client";

import { Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const ChipSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(21),
  height: theme.spacing(4),
  borderRadius: theme.spacing(2),
}));

export default ChipSkeleton;
