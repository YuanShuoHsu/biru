import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

export const CenterStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  alignSelf: "center",
  flex: 1,
  gap: theme.spacing(4),
  justifyContent: "center",
  maxWidth: theme.breakpoints.values.md,
  width: "100%",
}));
