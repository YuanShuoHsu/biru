// https://nextjs.org/docs/app/guides/lazy-loading#with-no-ssr

"use client";

import dynamic from "next/dynamic";

import { GAME_ASPECT_RATIO } from "./constants";
import GameLeaderboard from "./Leaderboard";

import { Skeleton, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  gap: theme.spacing(2),
}));

const StyledSkeleton = styled(Skeleton)({
  width: "100%",
  height: "auto",
  aspectRatio: GAME_ASPECT_RATIO,
});

const GameRunner = dynamic(() => import("./Runner"), {
  loading: () => <StyledSkeleton variant="rounded" />,
  ssr: false,
});

interface GameProps {
  autoFocus?: boolean;
}

const Game = ({ autoFocus }: GameProps) => (
  <StyledStack>
    <GameRunner autoFocus={autoFocus} />
    <GameLeaderboard />
  </StyledStack>
);

export default Game;
