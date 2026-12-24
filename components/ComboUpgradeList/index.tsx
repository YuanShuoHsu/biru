// https://mui.com/material-ui/react-list/#ControlledStateList.tsx

import { useTranslations } from "next-intl";
import { useId } from "react";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { ChevronRight } from "@mui/icons-material";
import {
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { ComboUpgrade } from "@/utils/menus";

const LabelStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const LabelTypography = styled(Typography)({
  fontWeight: "bold",
});

const NameListItemText = styled(ListItemText)({
  overflowWrap: "anywhere",
});

const PriceTypography = styled(Typography)(({ theme }) => ({
  flexShrink: 0,
  marginLeft: theme.spacing(2),
}));

interface ComboUpgradeListProps {
  onSelect: (upgrade: ComboUpgrade) => void;
  upgrades: ComboUpgrade[];
}

const ComboUpgradeList = ({ onSelect, upgrades }: ComboUpgradeListProps) => {
  const labelId = useId();

  const formatMoney = useFormatMoney();

  const tOrder = useTranslations("order");

  const getPriceLabel = ({
    combo,
    extraCost,
    hasVariablePrice,
  }: ComboUpgrade) => {
    const price = `${extraCost < 0 ? "-" : "+"}${formatMoney(
      Math.abs(extraCost),
      combo.offers[0]?.priceCurrency,
    )}`;

    return hasVariablePrice ? tOrder("menuItem.priceFrom", { price }) : price;
  };

  return (
    <LabelStack>
      <LabelTypography color="textSecondary" id={labelId} variant="subtitle2">
        {tOrder("menuItem.comboUpgrade.label")}
      </LabelTypography>
      <Paper variant="outlined">
        <List aria-labelledby={labelId} disablePadding>
          {upgrades.map((upgrade, index) => (
            <ListItem
              key={upgrade.combo.id}
              disablePadding
              divider={index < upgrades.length - 1}
            >
              <ListItemButton onClick={() => onSelect(upgrade)}>
                <NameListItemText
                  primary={upgrade.combo.name}
                  slotProps={{ primary: { variant: "body2" } }}
                />
                <PriceTypography color="primary" variant="body2">
                  {getPriceLabel(upgrade)}
                </PriceTypography>
                <ChevronRight color="action" />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Paper>
    </LabelStack>
  );
};

export default ComboUpgradeList;
