import {
  leaderboardBoardValues,
  leaderboardScopeValues,
  type components,
} from "@/types/api";

export type Leaderboard = components["schemas"]["LeaderboardDto"];
export type LeaderboardBoard = (typeof leaderboardBoardValues)[number];
export type LeaderboardScope = (typeof leaderboardScopeValues)[number];
export type MyLeaderboardRank = components["schemas"]["MyLeaderboardRankDto"];
