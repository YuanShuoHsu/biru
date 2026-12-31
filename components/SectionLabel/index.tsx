import { Typography, type TypographyProps } from "@mui/material";
import { styled } from "@mui/material/styles";

const SectionLabel = styled(Typography)<TypographyProps>(({ theme }) => ({
  fontWeight: "bold",
  color: theme.vars.palette.primary.main,

  ...theme.applyStyles("dark", {
    color: theme.vars.palette.secondary.main,
  }),
}));

export default SectionLabel;
