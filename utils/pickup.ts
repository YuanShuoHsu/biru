import type { Dayjs } from "dayjs";

import { PICKUP_MINUTES_STEP } from "@/constants/pickup";

import type { OrganizationResponse } from "@/types/organizations";

import {
  getOpeningDay,
  MINUTES_PER_DAY,
  minuteOfDay,
} from "@/utils/openingHours";

export interface PickupWindow {
  cutoffMinutes: number;
  from: Dayjs;
  openingHours: string;
  specialHours: OrganizationResponse["specialHours"];
  to: Dayjs;
}

type PickupOrganization = Pick<
  OrganizationResponse,
  | "openingHours"
  | "pickupCutoffMinutes"
  | "pickupLeadMinutes"
  | "pickupMaxAdvanceDays"
  | "specialHours"
>;

export const getPickupLeadMinutes = (
  organization: PickupOrganization,
  cartLeadTimeMinutes = 0,
): number => Math.max(organization.pickupLeadMinutes, cartLeadTimeMinutes);

export const getPickupWindow = (
  organization: PickupOrganization,
  now: Dayjs,
  cartLeadTimeMinutes = 0,
): PickupWindow => {
  const base = now.startOf("minute");

  return {
    cutoffMinutes: organization.pickupCutoffMinutes,
    from: base.add(
      getPickupLeadMinutes(organization, cartLeadTimeMinutes),
      "minute",
    ),
    openingHours: organization.openingHours || "",
    specialHours: organization.specialHours,
    to: base.add(organization.pickupMaxAdvanceDays, "day").endOf("day"),
  };
};

const stepMinutesFrom = (start: number, length: number): number[] =>
  Array.from(
    { length: length / PICKUP_MINUTES_STEP },
    (_, index) => start + index * PICKUP_MINUTES_STEP,
  );

const DAY_MINUTES = stepMinutesFrom(0, MINUTES_PER_DAY);

const findPickupMinute = (
  { cutoffMinutes, from, openingHours, specialHours, to }: PickupWindow,
  availableHours: string[],
  date: Dayjs,
  minutes: number[],
): number | undefined => {
  if (date.isBefore(from, "day") || date.isAfter(to, "day")) return undefined;

  const store = getOpeningDay(openingHours, date, specialHours);
  const items = availableHours.map((hours) => getOpeningDay(hours, date));
  if (!store.isOpen || items.some(({ isOpen }) => !isOpen)) return undefined;

  const earliest = date.isSame(from, "day") ? minuteOfDay(from) : 0;
  const latest = date.isSame(to, "day") ? minuteOfDay(to) : MINUTES_PER_DAY;

  return minutes.find(
    (minute) =>
      minute >= earliest &&
      minute <= latest &&
      store.isOpenAt(minute) &&
      items.every((item) => item.isOpenAt(minute)) &&
      store.minutesUntilClose(minute, cutoffMinutes) >= cutoffMinutes,
  );
};

const hasPickupMinute = (
  ...args: Parameters<typeof findPickupMinute>
): boolean => findPickupMinute(...args) !== undefined;

export const isPickupTime = (
  pickupWindow: PickupWindow,
  availableHours: string[],
  at: Dayjs,
): boolean =>
  hasPickupMinute(pickupWindow, availableHours, at, [minuteOfDay(at)]);

export const hasPickupTimeInHour = (
  pickupWindow: PickupWindow,
  availableHours: string[],
  at: Dayjs,
): boolean =>
  hasPickupMinute(
    pickupWindow,
    availableHours,
    at,
    stepMinutesFrom(at.hour() * 60, 60),
  );

export const hasPickupTimeOnDate = (
  pickupWindow: PickupWindow,
  availableHours: string[],
  date: Dayjs,
): boolean => hasPickupMinute(pickupWindow, availableHours, date, DAY_MINUTES);

const getPickupDates = ({ from, to }: PickupWindow): Dayjs[] =>
  Array.from({ length: Math.max(to.diff(from, "day") + 1, 0) }, (_, index) =>
    from.add(index, "day"),
  );

export const hasPickupTimeInWindow = (
  pickupWindow: PickupWindow,
  availableHours: string[],
): boolean => {
  return getPickupDates(pickupWindow).some((date) =>
    hasPickupTimeOnDate(pickupWindow, availableHours, date),
  );
};

// 留幾分鐘填資料，送出時才不會剛好過期
const CHECKOUT_BUFFER_MINUTES = 5;

export const getEarliestPickupTime = (
  pickupWindow: PickupWindow,
  availableHours: string[],
): Dayjs | null => {
  const from = pickupWindow.from.add(CHECKOUT_BUFFER_MINUTES, "minute");

  for (const date of getPickupDates({ ...pickupWindow, from })) {
    const minute = findPickupMinute(
      { ...pickupWindow, from },
      availableHours,
      date,
      DAY_MINUTES,
    );
    if (minute !== undefined)
      return date
        .hour(Math.floor(minute / 60))
        .minute(minute % 60)
        .second(0)
        .millisecond(0);
  }

  return null;
};
