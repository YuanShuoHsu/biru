import { leaderboardBoardValues } from "@/types/api";

export const leaderboardTabValues = [
  ...leaderboardBoardValues,
  "milestones",
] as const;

export type LeaderboardTab = (typeof leaderboardTabValues)[number];
