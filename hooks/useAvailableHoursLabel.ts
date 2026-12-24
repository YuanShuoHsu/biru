import { useTranslations } from "next-intl";

import { useOpeningHoursText } from "@/hooks/useOpeningHoursText";

export const useAvailableHoursLabel = () => {
  const getOpeningHoursText = useOpeningHoursText();

  const tOrder = useTranslations("order");

  return (availableHours: string | null | undefined) =>
    availableHours
      ? tOrder("menuItem.availableHours", {
          value: getOpeningHoursText(availableHours),
        })
      : "";
};
