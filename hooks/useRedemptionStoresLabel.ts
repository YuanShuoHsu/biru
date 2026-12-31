import { useFormatter, useTranslations } from "next-intl";

import type { PrepaidPlan } from "@/types/prepaidPlans";

export const useRedemptionStoresLabel = () => {
  const format = useFormatter();

  const tPrepaid = useTranslations("prepaid");

  return (stores: PrepaidPlan["redemptionStores"]) =>
    stores.length
      ? tPrepaid("plan.redemptionStores", {
          stores: format.list(
            stores.map(({ name }) => name),
            "enumeration",
          ),
        })
      : tPrepaid("plan.noRedemptionStores");
};
