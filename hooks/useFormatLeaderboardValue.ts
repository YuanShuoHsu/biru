import { useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import type { LeaderboardBoard } from "@/types/leaderboards";

export const useFormatLeaderboardValue = () => {
  const formatMoney = useFormatMoney();

  const tLeaderboards = useTranslations("leaderboards");

  return (board: LeaderboardBoard, value: number, currency: string | null) => {
    switch (board) {
      case "spending":
        return formatMoney(value, currency);
      case "visits":
        return tLeaderboards("days", { count: value });
      case "game":
        return tLeaderboards("points", { count: value });
    }
  };
};
