"use client";

import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

export const StoreStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  alignItems: "center",
  gap: theme.spacing(1),

  [theme.breakpoints.up("sm")]: {
    width: "auto",
  },
}));
