"use client";

import { ExpandLess, ExpandMore, RestaurantMenu } from "@mui/icons-material";
import {
  Button,
  Card,
  CardContent,
  CardMedia,
  Typography,
} from "@mui/material";
import { type CSSObject, styled } from "@mui/material/styles";
import { useTranslations } from "next-intl";
import { useCallback, useId, useState } from "react";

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

const DescriptionTypography = styled(Typography, {
  shouldForwardProp: (prop) => prop !== "expanded",
})<{ expanded: boolean }>({
  ...wrapStyle,
  whiteSpace: "pre-line",

  variants: [
    {
      props: { expanded: false },
      style: {
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
      },
    },
  ],
});

const ToggleButton = styled(Button)({
  alignSelf: "flex-start",
});

const MenuCard = () => {
  const { menu } = useMenuStore((state) => state);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  const descriptionId = useId();

  const tOrder = useTranslations("order");

  const observeDescription = useCallback((element: HTMLElement | null) => {
    if (!element) return;

    const resizeObserver = new ResizeObserver(() =>
      setClamped(element.scrollHeight > element.clientHeight),
    );
    resizeObserver.observe(element);

    return () => resizeObserver.disconnect();
  }, []);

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
          <DescriptionTypography
            color="textSecondary"
            expanded={expanded}
            id={descriptionId}
            ref={observeDescription}
            variant="body2"
          >
            {menu.description}
          </DescriptionTypography>
        )}
        {(expanded || clamped) && (
          <ToggleButton
            aria-controls={descriptionId}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            size="small"
            startIcon={expanded ? <ExpandLess /> : <ExpandMore />}
          >
            {tOrder(expanded ? "diningRules.collapse" : "diningRules.expand")}
          </ToggleButton>
        )}
      </StyledCardContent>
    </StyledCard>
  );
};

export default MenuCard;
