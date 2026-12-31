import { Box, type BoxProps } from "@mui/material";
import { styled } from "@mui/material/styles";

const GradientBox = styled(Box)<BoxProps>(({ theme }) => ({
  background: `linear-gradient(90deg, ${theme.vars.palette.primary.main}, ${theme.vars.palette.secondary.main})`,
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
  backgroundClip: "text",
}));

export default GradientBox;
