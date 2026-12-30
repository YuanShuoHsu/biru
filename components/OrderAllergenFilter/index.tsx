"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { FilterList, FilterListOff } from "@mui/icons-material";
import {
  Badge,
  Checkbox,
  IconButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Tooltip,
} from "@mui/material";

import { useOrderSearchStore } from "@/providers/order-search-store-provider";

import { allergenValues } from "@/types/api";
import type { Allergen } from "@/types/menus";

const OrderAllergenFilter = () => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const tOrder = useTranslations("order");

  const { clearExcludedAllergens, excludedAllergens, setExcludedAllergens } =
    useOrderSearchStore((state) => state);

  useEffect(() => () => clearExcludedAllergens(), [clearExcludedAllergens]);

  const label = tOrder("mode.storeSlug.tableNumber.allergenFilter.label");

  const handleToggle = (allergen: Allergen) =>
    setExcludedAllergens(
      allergenValues.filter((value) =>
        value === allergen
          ? !excludedAllergens.includes(value)
          : excludedAllergens.includes(value),
      ),
    );

  const handleClear = () => {
    clearExcludedAllergens();
    setAnchorEl(null);
  };

  return (
    <>
      <Tooltip title={label}>
        <IconButton
          aria-label={label}
          edge="end"
          onClick={(event) => setAnchorEl(event.currentTarget)}
          size="small"
        >
          <Badge
            badgeContent={excludedAllergens.length}
            color="secondary"
            overlap="circular"
          >
            <FilterList />
          </Badge>
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        open={!!anchorEl}
      >
        <ListSubheader>{label}</ListSubheader>
        <MenuItem
          dense
          disabled={!excludedAllergens.length}
          divider
          onClick={handleClear}
        >
          <ListItemIcon>
            <FilterListOff fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary={tOrder("mode.storeSlug.tableNumber.allergenFilter.clear")}
          />
        </MenuItem>
        {allergenValues.map((allergen) => (
          <MenuItem dense key={allergen} onClick={() => handleToggle(allergen)}>
            <Checkbox
              checked={excludedAllergens.includes(allergen)}
              disableRipple
              edge="start"
              size="small"
              tabIndex={-1}
            />
            <ListItemText
              primary={tOrder(`menuItem.labels.allergens.options.${allergen}`)}
            />
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

export default OrderAllergenFilter;
