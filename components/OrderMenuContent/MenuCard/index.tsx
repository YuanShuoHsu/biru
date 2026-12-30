"use client";

import { Article, RestaurantMenu } from "@mui/icons-material";
import {
  Avatar,
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

import DiningRules from "./DiningRules";
import DiningTags from "./DiningTags";

import { useDialogStore } from "@/providers/dialog-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

const MenuAvatar = styled(Avatar)(({ theme }) => ({
  width: theme.spacing(7),
  height: theme.spacing(7),
  backgroundColor: theme.vars.palette.action.hover,
}));

const StyledCardHeader = styled(CardHeader)(({ theme }) => ({
  "& .MuiCardHeader-content": {
    display: "flex",
    flexDirection: "column",
    gap: theme.spacing(0.5),
  },
}));

const NameTypography = styled(Typography)({
  fontWeight: "bold",
  overflowWrap: "anywhere",
});

const StyledCardContent = styled(CardContent)(({ theme }) => ({
  paddingBlock: 0,

  "&:last-child": {
    paddingBottom: theme.spacing(2),
  },
}));

const SectionsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const MenuCard = () => {
  const { setDialog } = useDialogStore((state) => state);
  const { menu } = useMenuStore((state) => state);
  const [clamped, setClamped] = useState(false);

  const tOrder = useTranslations("order");

  const observeLines = useCallback((element: HTMLElement | null) => {
    if (!element) return;

    const resizeObserver = new ResizeObserver(() =>
      setClamped(element.scrollHeight > element.clientHeight),
    );
    resizeObserver.observe(element);

    return () => resizeObserver.disconnect();
  }, []);

  if (!menu?.imageUrl && !menu?.description) return null;

  const [intro = "", ...otherSections] =
    menu.description?.trim().split(/\n\s*\n/) ?? [];
  const [tagsLine = ""] =
    /^#\S+([^\S\n]+#\S+)*[^\S\n]*(?=\n|$)/.exec(intro) ?? [];
  const tags = tagsLine.match(/#\S+/g)?.map((tag) => tag.slice(1)) ?? [];
  const highlights = intro.slice(tagsLine.length).trim();

  const handleReadAll = () =>
    setDialog({
      content: (
        <SectionsStack>
          {tags.length > 0 && <DiningTags tags={tags} />}
          {highlights && <DiningRules section={highlights} />}
          {otherSections.map((section, index) => (
            <DiningRules key={index} section={section} />
          ))}
        </SectionsStack>
      ),
      open: true,
      scroll: "paper",
      showConfirm: false,
      title: menu.name,
    });

  return (
    <Card variant="outlined">
      <StyledCardHeader
        avatar={
          <MenuAvatar alt="" src={menu.imageUrl ?? undefined} variant="rounded">
            <RestaurantMenu color="disabled" />
          </MenuAvatar>
        }
        disableTypography
        subheader={tags.length > 0 && <DiningTags tags={tags} />}
        title={<NameTypography variant="subtitle1">{menu.name}</NameTypography>}
      />
      {highlights && (
        <StyledCardContent>
          <DiningRules dense linesRef={observeLines} section={highlights} />
        </StyledCardContent>
      )}
      {(otherSections.length > 0 || clamped) && (
        <CardActions>
          <Button
            aria-haspopup="dialog"
            onClick={handleReadAll}
            size="small"
            startIcon={<Article />}
          >
            {tOrder("diningRules.expand")}
          </Button>
        </CardActions>
      )}
    </Card>
  );
};

export default MenuCard;
