import { useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import type { PrepaidPlan } from "@/types/prepaidPlans";

export const usePrepaidUnitPriceLabel = ({
  currency,
  giftQuantity,
  paidQuantity,
  unitPrice,
}: Pick<
  PrepaidPlan,
  "currency" | "giftQuantity" | "paidQuantity" | "unitPrice"
>) => {
  const formatMoney = useFormatMoney();

  const tPrepaid = useTranslations("prepaid");

  if (!giftQuantity)
    return tPrepaid("plan.unitPrice", {
      amount: formatMoney(Number(unitPrice), currency),
    });

  const average =
    (Number(unitPrice) * paidQuantity) / (paidQuantity + giftQuantity);

  return tPrepaid(
    Number.isInteger(average) ? "plan.averagePrice" : "plan.averagePriceAbout",
    { amount: formatMoney(Math.round(average), currency) },
  );
};
