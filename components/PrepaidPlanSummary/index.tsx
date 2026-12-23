"use client";

import { useLocale, useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { PrepaidPlan } from "@/types/prepaidPlans";

import { localize } from "@/utils/locale";
import { PREPAID_CURRENCY } from "@/utils/prepaidTickets";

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
}

const PrepaidPlanSummary = ({
  plan: { catalogItem, giftQuantity, name, paidQuantity, unitPrice },
}: PrepaidPlanSummaryProps) => {
  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const tPrepaid = useTranslations("prepaid");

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
        <BoldTypography variant="body1">
          {giftQuantity
            ? tPrepaid("plan.quantityWithGift", {
                gift: giftQuantity,
                paid: paidQuantity,
              })
            : tPrepaid("plan.quantity", { paid: paidQuantity })}
        </BoldTypography>
        <PriceStack direction="row">
          <BoldTypography color="primary" variant="h5">
            {formatMoney(Number(unitPrice) * paidQuantity, PREPAID_CURRENCY)}
          </BoldTypography>
          <Typography color="textSecondary" variant="body2">
            {tPrepaid("plan.unitPrice", {
              amount: formatMoney(Number(unitPrice), PREPAID_CURRENCY),
            })}
          </Typography>
        </PriceStack>
      </Stack>
    </>
  );
};

export default PrepaidPlanSummary;
