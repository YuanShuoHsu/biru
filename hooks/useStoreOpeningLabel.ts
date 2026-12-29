import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";

import { STORE_TIMEZONE } from "@/constants/timezone";

import type { OrganizationResponse } from "@/types/organizations";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const useStoreOpeningLabel = () => {
  const format = useFormatter();

  const tStoreOpening = useTranslations("storeOpening");

  return ({ openingDate }: Pick<OrganizationResponse, "openingDate">) =>
    openingDate
      ? tStoreOpening("opensOn", {
          date: format.dateTime(
            dayjs.tz(openingDate, STORE_TIMEZONE).toDate(),
            { day: "numeric", month: "long", timeZone: STORE_TIMEZONE },
          ),
        })
      : tStoreOpening("comingSoon");
};
