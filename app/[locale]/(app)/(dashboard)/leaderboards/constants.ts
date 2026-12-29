import { leaderboardBoardValues } from "@/types/api";
import type { LeaderboardBoard } from "@/types/leaderboards";

const DEFAULT_BOARD: LeaderboardBoard = "visits";

export const leaderboardTabValues = [
  DEFAULT_BOARD,
  ...leaderboardBoardValues.filter((board) => board !== DEFAULT_BOARD),
  "milestones",
] as const;

export type LeaderboardTab = (typeof leaderboardTabValues)[number];
