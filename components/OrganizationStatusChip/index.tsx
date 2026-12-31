"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { io } from "next/cache";
import { useNow, useTranslations } from "next-intl";
import { use } from "react";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useStoreOpeningLabel } from "@/hooks/useStoreOpeningLabel";

import { Chip } from "@mui/material";

import type { OrganizationResponse } from "@/types/organizations";

import { isOpenAt } from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

interface OrganizationStatusChipProps {
  organization: OrganizationResponse;
}

const OrganizationStatusChip = ({
  organization,
}: OrganizationStatusChipProps) => {
  // https://nextjs.org/docs/app/api-reference/functions/io#usage
  use(io());
  const now = dayjs(useNow({ updateInterval: 60_000 })).tz(STORE_TIMEZONE);

  const getOpeningLabel = useStoreOpeningLabel();

  const tHomeStores = useTranslations("home.stores");

  const { comingSoon, openingHours, specialHours } = organization;
  const isOpen = !comingSoon && isOpenAt(openingHours ?? "", now, specialHours);

  return (
    <Chip
      color={comingSoon ? "info" : isOpen ? "success" : "default"}
      label={
        comingSoon
          ? getOpeningLabel(organization)
          : tHomeStores(isOpen ? "open" : "closed")
      }
      size="small"
    />
  );
};

export default OrganizationStatusChip;
