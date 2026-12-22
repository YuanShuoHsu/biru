// https://nextjs.org/docs/app/guides/lazy-loading#with-no-ssr

"use client";

import dynamic from "next/dynamic";

import { GAME_ASPECT_RATIO } from "./constants";

import { Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledSkeleton = styled(Skeleton)({
  width: "100%",
  height: "auto",
  aspectRatio: GAME_ASPECT_RATIO,
});

const Game = dynamic(() => import("./Runner"), {
  loading: () => <StyledSkeleton variant="rounded" />,
  ssr: false,
});

export default Game;
