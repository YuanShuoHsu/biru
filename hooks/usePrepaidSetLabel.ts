import { useTranslations } from "next-intl";

import type { PrepaidPlan } from "@/types/prepaidPlans";

interface PrepaidSetLabelOptions
  extends Pick<PrepaidPlan, "giftQuantity" | "paidQuantity"> {
  setQuantity: number;
}

export const usePrepaidSetLabel = ({
  giftQuantity,
  paidQuantity,
  setQuantity,
}: PrepaidSetLabelOptions) => {
  const tPrepaid = useTranslations("prepaid");

  const set = giftQuantity
    ? tPrepaid("plan.quantityWithGift", {
        gift: giftQuantity,
        paid: paidQuantity,
      })
    : tPrepaid("plan.quantity", { paid: paidQuantity });

  return setQuantity > 1
    ? tPrepaid("plan.sets", {
        count: setQuantity,
        set,
        total: (paidQuantity + giftQuantity) * setQuantity,
      })
    : set;
};
