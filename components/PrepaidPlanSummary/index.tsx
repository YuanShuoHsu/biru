"use client";

import { useLocale, useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { usePrepaidSetLabel } from "@/hooks/usePrepaidSetLabel";
import { useRedemptionStoresLabel } from "@/hooks/useRedemptionStoresLabel";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { PrepaidPlan } from "@/types/prepaidPlans";

import { localize } from "@/utils/locale";

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

interface PrepaidPlanSummaryProps {
  plan: PrepaidPlan;
  setQuantity: number;
}

const PrepaidPlanSummary = ({
  plan: {
    catalogItem,
    currency,
    giftQuantity,
    name,
    paidQuantity,
    redemptionStores,
    unitPrice,
  },
  setQuantity,
}: PrepaidPlanSummaryProps) => {
  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tPrepaid = useTranslations("prepaid");

  const setLabel = usePrepaidSetLabel({
    giftQuantity,
    paidQuantity,
    setQuantity: 1,
  });

  const redemptionStoresLabel = useRedemptionStoresLabel();

  const setPrice = Number(unitPrice) * paidQuantity;
  const average = setPrice / (paidQuantity + giftQuantity);
  const unitPriceKey = !giftQuantity
    ? "unitPrice"
    : Number.isInteger(average)
      ? "averagePrice"
      : "averagePriceAbout";
  const unitPriceLabel = tPrepaid(`plan.${unitPriceKey}`, {
    amount: formatMoney(
      giftQuantity ? Math.round(average) : Number(unitPrice),
      currency,
    ),
  });

  return (
    <>
      <Stack>
        <BoldTypography variant="h6">{localize(name, locale)}</BoldTypography>
        <Typography color="textSecondary" variant="body2">
          {tPrepaid("plan.redeems", {
            name: localize(catalogItem.name, locale),
          })}
        </Typography>
        <Typography color="textSecondary" variant="body2">
          {redemptionStoresLabel(redemptionStores)}
        </Typography>
      </Stack>
      <Stack>
        <BoldTypography color="primary" variant="h5">
          {formatMoney(setPrice * setQuantity, currency)}
        </BoldTypography>
        <Typography color="textSecondary" variant="body2">
          {[setLabel, unitPriceLabel].join(tCommon("middleDot"))}
        </Typography>
      </Stack>
    </>
  );
};

export default PrepaidPlanSummary;
