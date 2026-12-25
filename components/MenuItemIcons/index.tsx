import { useTranslations } from "next-intl";

import CaffeineIcon from "@/components/CaffeineIcon";
import ChiliIcon from "@/components/ChiliIcon";

import {
  CHILI_COUNT,
  RESTRICTED_DIET_ICONS,
  SERVING_TEMPERATURE_ICONS,
} from "@/constants/menus";

import { hasSpiceOptions } from "@/utils/menus";

import { AutoAwesome, ThumbUp } from "@mui/icons-material";
import { Box } from "@mui/material";
import { amber, deepOrange } from "@mui/material/colors";
import { styled } from "@mui/material/styles";

import type { OrderMenuItem } from "@/types/menus";

const IconBox = styled(Box)(({ theme }) => ({
  display: "flex",
  flexShrink: 0,
  gap: theme.spacing(0.5),
}));

const StyledAutoAwesome = styled(AutoAwesome)(({ theme }) => ({
  color: amber[700],

  ...theme.applyStyles("dark", {
    color: amber[300],
  }),
}));

const ChiliBox = styled(Box)({
  display: "flex",
});

const StyledChiliIcon = styled(ChiliIcon)(({ theme }) => ({
  color: deepOrange[700],

  ...theme.applyStyles("dark", {
    color: deepOrange[300],
  }),
}));

interface MenuItemIconsProps {
  isLatest: boolean;
  isTopSold: boolean;
  menuItem: OrderMenuItem;
}

const MenuItemIcons = ({
  isLatest,
  isTopSold,
  menuItem,
}: MenuItemIconsProps) => {
  const tOrder = useTranslations("order");

  const {
    caffeineLevel,
    fixedSpiceLevel,
    servingTemperatures,
    suitableForDiet,
  } = menuItem;
  const diets = suitableForDiet || [];
  const chilies = fixedSpiceLevel ? CHILI_COUNT[fixedSpiceLevel] : 0;
  const spiceAdjustable = !fixedSpiceLevel && hasSpiceOptions(menuItem);

  if (
    !isTopSold &&
    !isLatest &&
    servingTemperatures.length === 0 &&
    !caffeineLevel &&
    !diets.some((value) => RESTRICTED_DIET_ICONS[value]) &&
    chilies === 0 &&
    !spiceAdjustable
  )
    return null;

  return (
    <IconBox>
      {isTopSold && (
        <ThumbUp
          color="primary"
          fontSize="small"
          titleAccess={tOrder("mode.storeSlug.tableNumber.topSold")}
        />
      )}
      {isLatest && (
        <StyledAutoAwesome
          fontSize="small"
          titleAccess={tOrder("mode.storeSlug.tableNumber.latest")}
        />
      )}
      {servingTemperatures.map((value) => {
        const Icon = SERVING_TEMPERATURE_ICONS[value];

        return (
          <Icon
            fontSize="small"
            key={value}
            titleAccess={tOrder(`menuItem.servingTemperatures.${value}`)}
          />
        );
      })}
      {caffeineLevel && <CaffeineIcon level={caffeineLevel} />}
      {fixedSpiceLevel && chilies > 0 && (
        <ChiliBox
          aria-label={tOrder(`menuItem.spiceLevels.${fixedSpiceLevel}`)}
          role="img"
          title={tOrder(`menuItem.spiceLevels.${fixedSpiceLevel}`)}
        >
          {Array.from({ length: chilies }, (_, index) => (
            <StyledChiliIcon aria-hidden fontSize="small" key={index} />
          ))}
        </ChiliBox>
      )}
      {spiceAdjustable && (
        <StyledChiliIcon
          fontSize="small"
          titleAccess={tOrder("menuItem.spiceAdjustable")}
        />
      )}
      {diets.map((value) => {
        const Icon = RESTRICTED_DIET_ICONS[value];
        if (!Icon) return null;

        return (
          <Icon
            fontSize="small"
            key={value}
            titleAccess={tOrder(`menuItem.diet.${value}`)}
          />
        );
      })}
    </IconBox>
  );
};

export default MenuItemIcons;
