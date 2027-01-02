import { FormLabel } from "@mui/material";
import { styled } from "@mui/material/styles";

const SectionFormLabel = styled(FormLabel)(({ theme }) => ({
  ...theme.typography.subtitle2,
  fontWeight: "bold",
  color: theme.vars.palette.primary.main,

  ...theme.applyStyles("dark", {
    color: theme.vars.palette.secondary.main,
  }),
}));

export default SectionFormLabel;
