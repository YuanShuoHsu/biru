import type { ElementType } from "react";

import { Stack, type SvgIconProps, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

interface HighlightedProps {
  highlighted?: boolean;
}

const StyledStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "highlighted",
})<HighlightedProps>(({ highlighted, theme }) => ({
  alignItems: "center",
  backgroundColor: highlighted
    ? theme.vars.palette.primary.main
    : theme.vars.palette.action.hover,
  borderRadius: theme.shape.borderRadius,
  color: highlighted
    ? theme.vars.palette.primary.contrastText
    : theme.vars.palette.text.primary,
  flex: 1,
  gap: theme.spacing(0.5),
  justifyContent: "center",
  minWidth: 0,
  padding: theme.spacing(1.5, 1),
  textAlign: "center",
}));

const LabelStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "highlighted",
})<HighlightedProps>(({ highlighted, theme }) => ({
  alignItems: "center",
  color: highlighted ? "inherit" : theme.vars.palette.text.secondary,
  gap: theme.spacing(0.5),
}));

const ValueTypography = styled(Typography)({
  fontWeight: "bold",
  lineHeight: 1.2,
});

interface StatTileProps extends HighlightedProps {
  icon: ElementType<SvgIconProps>;
  label: string;
  value: string;
}

const StatTile = ({ highlighted, icon: Icon, label, value }: StatTileProps) => (
  <StyledStack highlighted={highlighted}>
    <LabelStack direction="row" highlighted={highlighted}>
      <Icon fontSize="inherit" />
      <Typography variant="caption">{label}</Typography>
    </LabelStack>
    <ValueTypography variant="h5">{value}</ValueTypography>
  </StyledStack>
);

export default StatTile;
