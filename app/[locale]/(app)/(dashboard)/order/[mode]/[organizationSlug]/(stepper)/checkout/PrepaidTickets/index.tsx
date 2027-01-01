"use client";

import { useTranslations } from "next-intl";

import ErrorAlert from "@/components/ErrorAlert";
import NumberSpinner from "@/components/NumberSpinner";

import { useCartOrderItems } from "@/hooks/useCartOrderItems";
import useCartQuote from "@/hooks/useCartQuote";
import { useChoiceLines } from "@/hooks/useChoiceLines";

import { Alert, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import { findItemById, getItemKey } from "@/utils/menus";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

interface PrepaidTicketsProps {
  hasCoupon: boolean;
}

const PrepaidTickets = ({ hasCoupon }: PrepaidTicketsProps) => {
  const { isPrepaidFailed, prepaidOptions, refreshPrepaidTickets } =
    useCartOrderItems();
  const { ownCupCouponQuantity } = useCartQuote();

  const { setPrepaidQuantity } = useCartStore((state) => state);
  const { menu } = useMenuStore((state) => state);

  const getItemChoiceLines = useChoiceLines();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  if (!isPrepaidFailed && !prepaidOptions.length) return null;

  return (
    <StyledStack>
      <Stack>
        <StyledTypography color="textSecondary" variant="subtitle2">
          {tOrder("checkout.prepaidTickets.label")}
        </StyledTypography>
        <Typography color="textSecondary" variant="caption">
          {tOrder("checkout.prepaidTickets.description")}
        </Typography>
      </Stack>
      {isPrepaidFailed && <ErrorAlert onRetry={refreshPrepaidTickets} />}
      {prepaidOptions.map(({ item, max, quantity }) => {
        const choiceNames = getItemChoiceLines(item)
          .flatMap(({ detail, text }) => (detail ? [text, detail] : text))
          .join(tCommon("delimiter"));
        const name = findItemById(menu, item.menuItemId)?.name ?? "";

        return (
          <NumberSpinner
            format={{ maximumFractionDigits: 0 }}
            fullWidth
            helperText={tOrder("checkout.prepaidTickets.max", { count: max })}
            key={getItemKey(item)}
            label={
              choiceNames
                ? `${name}${tCommon("parenthesisOpen")}${choiceNames}${tCommon("parenthesisClose")}`
                : name
            }
            max={max}
            min={0}
            onValueChange={(value) =>
              value !== null && setPrepaidQuantity(item, Math.round(value))
            }
            size="small"
            value={quantity}
          />
        );
      })}
      {!hasCoupon && ownCupCouponQuantity > 0 && (
        <Alert severity="info">
          {tOrder("checkout.prepaidTickets.ownCupCoupon", {
            count: ownCupCouponQuantity,
          })}
        </Alert>
      )}
    </StyledStack>
  );
};

export default PrepaidTickets;
