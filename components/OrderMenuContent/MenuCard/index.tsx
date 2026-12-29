"use client";

import { RestaurantMenu } from "@mui/icons-material";
import { Card, CardContent, CardMedia, Typography } from "@mui/material";
import { type CSSObject, styled } from "@mui/material/styles";

import { useMenuStore } from "@/providers/menu-store-provider";

const StyledCard = styled(Card)({
  display: "flex",
});

const StyledCardMedia = styled(CardMedia)(({ theme }) => ({
  width: theme.spacing(12),
  backgroundColor: theme.vars.palette.action.hover,
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  flexShrink: 0,

  [theme.breakpoints.up("sm")]: {
    width: theme.spacing(25),
  },
}));

const StyledCardContent = styled(CardContent)(({ theme }) => ({
  flex: 1,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
}));

const wrapStyle: CSSObject = {
  overflowWrap: "anywhere",
};

const NameTypography = styled(Typography)({
  ...wrapStyle,
  fontWeight: "bold",
});

const DescriptionTypography = styled(Typography)(({ theme }) => ({
  ...wrapStyle,
  whiteSpace: "pre-line",

  [theme.breakpoints.down("sm")]: {
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
  },
}));

const MenuCard = () => {
  const { menu } = useMenuStore((state) => state);

  if (!menu?.imageUrl && !menu?.description) return null;

  return (
    <StyledCard variant="outlined">
      <StyledCardMedia image={menu?.imageUrl ?? undefined}>
        {!menu?.imageUrl && (
          <RestaurantMenu color="disabled" fontSize="large" />
        )}
      </StyledCardMedia>
      <StyledCardContent>
        <NameTypography variant="subtitle1">{menu?.name}</NameTypography>
        {menu?.description && (
          <DescriptionTypography color="textSecondary" variant="body2">
            {menu.description}
          </DescriptionTypography>
        )}
      </StyledCardContent>
    </StyledCard>
  );
};

export default MenuCard;
