import { useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import type { LeaderboardBoard } from "@/types/leaderboards";

const LEADERBOARD_CURRENCY = "TWD";

export const useFormatLeaderboardValue = () => {
  const formatMoney = useFormatMoney();

  const tLeaderboards = useTranslations("leaderboards");

  return (board: LeaderboardBoard, value: number) => {
    switch (board) {
      case "spending":
        return formatMoney(value, LEADERBOARD_CURRENCY);
      case "visits":
        return tLeaderboards("days", { count: value });
      case "game":
        return tLeaderboards("points", { count: value });
    }
  };
};
