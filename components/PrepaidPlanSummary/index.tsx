"use client";

import { useLocale, useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { usePrepaidSetLabel } from "@/hooks/usePrepaidSetLabel";
import { usePrepaidUnitPriceLabel } from "@/hooks/usePrepaidUnitPriceLabel";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { PrepaidPlan } from "@/types/prepaidPlans";

import { localize } from "@/utils/locale";

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const PriceStack = styled(Stack)(({ theme }) => ({
  alignItems: "baseline",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface PrepaidPlanSummaryProps {
  plan: PrepaidPlan;
  setQuantity: number;
}

const PrepaidPlanSummary = ({ plan, setQuantity }: PrepaidPlanSummaryProps) => {
  const { catalogItem, currency, giftQuantity, name, paidQuantity, unitPrice } =
    plan;

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const tPrepaid = useTranslations("prepaid");

  const setLabel = usePrepaidSetLabel({
    giftQuantity,
    paidQuantity,
    setQuantity,
  });
  const unitPriceLabel = usePrepaidUnitPriceLabel(plan);

  return (
    <>
      <Stack>
        <BoldTypography variant="h6">{localize(name, locale)}</BoldTypography>
        <Typography color="textSecondary" variant="body2">
          {tPrepaid("plan.redeems", {
            name: localize(catalogItem.name, locale),
          })}
        </Typography>
      </Stack>
      <Stack>
        <BoldTypography variant="body1">{setLabel}</BoldTypography>
        <PriceStack direction="row">
          <BoldTypography color="primary" variant="h5">
            {formatMoney(
              Number(unitPrice) * paidQuantity * setQuantity,
              currency,
            )}
          </BoldTypography>
          <Typography color="textSecondary" variant="body2">
            {unitPriceLabel}
          </Typography>
        </PriceStack>
      </Stack>
    </>
  );
};

export default PrepaidPlanSummary;
