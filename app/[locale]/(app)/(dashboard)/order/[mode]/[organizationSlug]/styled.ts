"use client";

import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

export const ActionStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),

  "&:empty": {
    display: "none",
  },
}));

export const ButtonStack = styled(ActionStack)(({ theme }) => ({
  maxWidth: theme.breakpoints.values.sm,

  "& > *": {
    flexGrow: 1,
  },
}));

export const StyledStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),

  [theme.breakpoints.up("sm")]: {
    justifyContent: "flex-end",
  },
}));
