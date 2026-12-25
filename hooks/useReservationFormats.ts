"use client";

import { useFormatter, useTranslations } from "next-intl";

import { STORE_TIMEZONE } from "@/constants/timezone";

export const useReservationFormats = () => {
  const format = useFormatter();

  const tReservations = useTranslations("reservations");

  return {
    // 只有日期的字串是 UTC 午夜，換成門市時區仍是同一天
    formatDate: (value: string) =>
      format.dateTime(new Date(value), {
        day: "2-digit",
        month: "2-digit",
        timeZone: STORE_TIMEZONE,
        weekday: "short",
        year: "numeric",
      }),
    formatTables: (tableNumbers: number[]) =>
      format.list(
        tableNumbers.map((number) => tReservations("tableNumber", { number })),
      ),
    formatTime: (value: string) =>
      format.dateTime(new Date(value), "time", { timeZone: STORE_TIMEZONE }),
  };
};
