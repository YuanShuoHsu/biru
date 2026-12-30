"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";

import { FilterList } from "@mui/icons-material";
import {
  Badge,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  IconButton,
  Popover,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useOrderSearchStore } from "@/providers/order-search-store-provider";

import { allergenValues } from "@/types/api";
import type { Allergen } from "@/types/menus";

const StyledPopover = styled(Popover)({
  "& .MuiPopover-paper": {
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
});

const TitleTypography = styled(Typography)(({ theme }) => ({
  borderBottom: `1px solid ${theme.vars.palette.divider}`,
  padding: theme.spacing(1.5, 2),
}));

const OptionsFormGroup = styled(FormGroup)(({ theme }) => ({
  flexWrap: "nowrap",
  overflowY: "auto",
  padding: theme.spacing(0.5, 2),
}));

const FooterBox = styled("div")(({ theme }) => ({
  borderTop: `1px solid ${theme.vars.palette.divider}`,
  display: "flex",
  justifyContent: "flex-end",
  padding: theme.spacing(1),
}));

const OrderAllergenFilter = () => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const titleId = useId();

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

  return (
    <>
      <Tooltip title={label}>
        <IconButton
          aria-expanded={!!anchorEl}
          aria-haspopup="dialog"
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
      <StyledPopover
        anchorEl={anchorEl}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        onClose={() => setAnchorEl(null)}
        open={!!anchorEl}
        slotProps={{ paper: { "aria-labelledby": titleId, role: "dialog" } }}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
      >
        <TitleTypography id={titleId} variant="subtitle2">
          {label}
        </TitleTypography>
        <OptionsFormGroup>
          {allergenValues.map((allergen) => (
            <FormControlLabel
              control={
                <Checkbox
                  checked={excludedAllergens.includes(allergen)}
                  onChange={() => handleToggle(allergen)}
                  size="small"
                />
              }
              key={allergen}
              label={tOrder(`menuItem.labels.allergens.options.${allergen}`)}
              slotProps={{ typography: { variant: "body2" } }}
            />
          ))}
        </OptionsFormGroup>
        <FooterBox>
          <Button
            disabled={!excludedAllergens.length}
            onClick={clearExcludedAllergens}
            size="small"
          >
            {tOrder("mode.storeSlug.tableNumber.allergenFilter.clear")}
          </Button>
        </FooterBox>
      </StyledPopover>
    </>
  );
};

export default OrderAllergenFilter;
