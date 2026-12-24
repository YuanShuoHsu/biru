import { useTranslations } from "next-intl";

import { formatOpeningHoursForDisplay } from "@/utils/openingHours";

export const useOpeningHoursText = () => {
  const tCommon = useTranslations("common");

  return (openingHours: string) =>
    formatOpeningHoursForDisplay(openingHours, {
      formatDay: (day) => tCommon(`location.openingHours.${day}`),
      formatNextDayTime: (time) =>
        tCommon("location.openingHours.nextDayTime", { time }),
      allDayLabel: tCommon("location.openingHours.allDay"),
      rangeSeparator: tCommon("location.openingHours.rangeSeparator"),
      delimiter: tCommon("delimiter"),
    }).join(tCommon("delimiter"));
};
