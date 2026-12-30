"use client";

import { Box, Grid, type GridProps, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrderBoardItem } from "@/types/orders";

export const COLUMN_SIZES: Record<
  OrderBoardItem["orderStatus"],
  GridProps["size"]
> = {
  OrderPaymentDue: { xs: 12, md: 4 },
  OrderProcessing: { xs: 12, sm: 6, md: 4 },
  OrderPickupAvailable: { xs: 12, sm: 6, md: 4 },
};

export const StyledBoardBox = styled(Box)(({ theme }) => ({
  flex: 1,
  minHeight: 0,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),

  "&:fullscreen": {
    padding: theme.spacing(3),
    backgroundColor: theme.vars.palette.background.default,
  },
}));

export const StyledHeaderStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  justifyContent: "space-between",
  alignItems: "center",
  gap: theme.spacing(1),

  [theme.breakpoints.up("sm")]: {
    justifyContent: "flex-end",
  },
}));

export const StyledContainerGrid = styled(Grid)(({ theme }) => ({
  flex: 1,
  minHeight: 0,
  alignContent: "flex-start",

  ":fullscreen > &": {
    flexWrap: "nowrap",
  },

  [theme.breakpoints.up("md")]: {
    flexWrap: "nowrap",
  },
}));
