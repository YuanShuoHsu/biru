"use client";

import { useRef } from "react";

import { useFullscreen } from "@/hooks/useFullscreen";

import { Grid, Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

import { orderBoardStatusValues } from "@/types/api";

import {
  COLUMN_SIZES,
  StyledBoardBox,
  StyledContainerGrid,
  StyledHeaderStack,
} from "./styled";

const ChipSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(21),
  height: theme.spacing(4),
  borderRadius: theme.spacing(2),
}));

const ButtonSkeleton = styled(Skeleton)(({ theme }) => ({
  width: theme.spacing(14),
  height: theme.spacing(4.5),
}));

const ColumnSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(16),

  [theme.breakpoints.up("md")]: {
    height: "100%",
  },
}));

const OrderBoardLoading = () => {
  const { isSupported } = useFullscreen(useRef(null));

  return (
    <StyledBoardBox aria-busy>
      <StyledHeaderStack direction="row">
        <ChipSkeleton variant="rounded" />
        {isSupported && <ButtonSkeleton variant="rounded" />}
      </StyledHeaderStack>
      <StyledContainerGrid container spacing={2}>
        {orderBoardStatusValues.map((status) => (
          <Grid key={status} size={COLUMN_SIZES[status]}>
            <ColumnSkeleton variant="rounded" />
          </Grid>
        ))}
      </StyledContainerGrid>
    </StyledBoardBox>
  );
};

export default OrderBoardLoading;
