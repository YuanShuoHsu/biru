import type { ElementType } from "react";

import {
  Stack,
  type SvgIconProps,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

type StatTileSize = "medium" | "large" | "xlarge";

interface SizeProps {
  size: StatTileSize;
}

const StyledStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "size",
})<SizeProps>(({ size, theme }) => ({
  alignItems: "center",
  backgroundColor: theme.vars.palette.action.hover,
  borderRadius: theme.shape.borderRadius,
  flex: 1,
  gap: theme.spacing(0.5),
  minWidth: 0,
  padding: theme.spacing(1.5, 1),
  textAlign: "center",

  ...(size !== "medium" && {
    [theme.breakpoints.up("md")]: {
      flex: size === "xlarge" ? 2 : 1,
      justifyContent: "center",

      "& .MuiTypography-caption": {
        fontSize: theme.typography.h6.fontSize,
      },

      "& .MuiTypography-h5": {
        fontSize: size === "xlarge" ? "6rem" : theme.typography.h3.fontSize,
      },
    },
  }),
}));

const LabelStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  color: theme.vars.palette.text.secondary,
  gap: theme.spacing(0.5),
}));

const ValueTypography = styled(Typography)({
  fontWeight: "bold",
  lineHeight: 1.2,
});

interface StatTileProps extends Pick<TypographyProps, "color"> {
  icon: ElementType<SvgIconProps>;
  label: string;
  size?: StatTileSize;
  value: string;
}

const StatTile = ({
  color,
  icon: Icon,
  label,
  size = "medium",
  value,
}: StatTileProps) => (
  <StyledStack size={size}>
    <LabelStack direction="row">
      <Icon fontSize="inherit" />
      <Typography variant="caption">{label}</Typography>
    </LabelStack>
    <ValueTypography color={color} variant="h5">
      {value}
    </ValueTypography>
  </StyledStack>
);

export default StatTile;
