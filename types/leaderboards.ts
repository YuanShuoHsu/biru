import {
  leaderboardBoardValues,
  leaderboardDisplayValues,
  leaderboardScopeValues,
  type components,
} from "@/types/api";

export type Leaderboard = components["schemas"]["LeaderboardDto"];
export type LeaderboardBoard = (typeof leaderboardBoardValues)[number];
export type LeaderboardDisplay = (typeof leaderboardDisplayValues)[number];
export type LeaderboardMilestone =
  components["schemas"]["LeaderboardMilestoneDto"];
export type LeaderboardProfile = components["schemas"]["LeaderboardProfileDto"];
export type LeaderboardScope = (typeof leaderboardScopeValues)[number];
export type MyCustomerSerial = components["schemas"]["MyCustomerSerialDto"];
export type MyLeaderboardRank = components["schemas"]["MyLeaderboardRankDto"];
export type UpdateLeaderboardProfileDto =
  components["schemas"]["UpdateLeaderboardProfileDto"];
