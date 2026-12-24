"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useNow } from "next-intl";
import { useParams } from "next/navigation";

import { ORDER_MODE } from "@/constants/orderMode";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useOrganization } from "@/hooks/organizations";

import type { RouteParams } from "@/types/routeParams";

import { isOpenAt } from "@/utils/openingHours";
import type { PickupWindow } from "@/utils/pickup";
import { getPickupWindow, hasPickupTimeInWindow } from "@/utils/pickup";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const RESULT_CACHE_LIMIT = 64;
const resultCache = new Map<string, boolean>();

const isOutsidePickupWindow = (
  pickupWindow: PickupWindow,
  availableHours: string,
): boolean => {
  const { cutoffMinutes, from, openingHours, specialHours, to } = pickupWindow;
  const specialKey = specialHours
    .map((special) =>
      [special.validFrom, special.validThrough, special.openingHours].join("~"),
    )
    .join(",");
  const key = `${from.valueOf()}|${to.valueOf()}|${cutoffMinutes}|${openingHours}|${specialKey}|${availableHours}`;

  const cached = resultCache.get(key);
  if (cached !== undefined) return cached;

  const result = !hasPickupTimeInWindow(pickupWindow, [availableHours]);
  resultCache.set(key, result);

  if (resultCache.size > RESULT_CACHE_LIMIT) {
    const oldest = resultCache.keys().next().value;
    if (oldest !== undefined) resultCache.delete(oldest);
  }

  return result;
};

export const useOutsideAvailableHours = () => {
  const { mode } = useParams<RouteParams<"mode">>();
  const organization = useOrganization();
  const now = dayjs(useNow({ updateInterval: 60_000 })).tz(STORE_TIMEZONE);

  return (availableHours: string | null | undefined) => {
    if (!availableHours) return false;

    if (mode !== ORDER_MODE.Pickup) return !isOpenAt(availableHours, now);

    if (!organization) return false;

    return isOutsidePickupWindow(
      getPickupWindow(organization, now),
      availableHours,
    );
  };
};
