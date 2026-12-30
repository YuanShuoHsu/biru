"use client";

import { Article, RestaurantMenu } from "@mui/icons-material";
import {
  Box,
  Button,
  Card,
  CardContent,
  CardMedia,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

import DiningRules from "./DiningRules";

import { useDialogStore } from "@/providers/dialog-store-provider";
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

const NameTypography = styled(Typography)({
  overflowWrap: "anywhere",
  fontWeight: "bold",
});

const HighlightsBox = styled(Box)(({ theme }) => ({
  ...theme.typography.body2,
  maxHeight: "12lh",
  overflow: "hidden",
}));

const ReadAllButton = styled(Button)({
  alignSelf: "flex-start",
});

const MenuCard = () => {
  const { setDialog } = useDialogStore((state) => state);
  const { menu } = useMenuStore((state) => state);
  const [clamped, setClamped] = useState(false);

  const tOrder = useTranslations("order");

  const observeHighlights = useCallback((element: HTMLElement | null) => {
    if (!element) return;

    const resizeObserver = new ResizeObserver(() =>
      setClamped(element.scrollHeight > element.clientHeight),
    );
    resizeObserver.observe(element);

    return () => resizeObserver.disconnect();
  }, []);

  if (!menu?.imageUrl && !menu?.description) return null;

  const sections = menu.description?.trim().split(/\n\s*\n/) ?? [];

  const handleReadAll = () =>
    setDialog({
      content: <DiningRules sections={sections} />,
      open: true,
      scroll: "paper",
      showConfirm: false,
      title: menu.name,
    });

  return (
    <StyledCard variant="outlined">
      <StyledCardMedia image={menu.imageUrl ?? undefined}>
        {!menu.imageUrl && <RestaurantMenu color="disabled" fontSize="large" />}
      </StyledCardMedia>
      <StyledCardContent>
        <NameTypography variant="subtitle1">{menu.name}</NameTypography>
        {menu.description && (
          <HighlightsBox ref={observeHighlights}>
            <DiningRules dense sections={sections.slice(0, 1)} />
          </HighlightsBox>
        )}
        {(sections.length > 1 || clamped) && (
          <ReadAllButton
            aria-haspopup="dialog"
            onClick={handleReadAll}
            size="small"
            startIcon={<Article />}
          >
            {tOrder("diningRules.expand")}
          </ReadAllButton>
        )}
      </StyledCardContent>
    </StyledCard>
  );
};

export default MenuCard;
