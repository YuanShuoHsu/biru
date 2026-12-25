"use client";

import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { GAME_ASPECT_RATIO } from "../constants";
import { createGame, type GameEngine, type GameSnapshot } from "./engine";

import { StyledCardContent } from "@/components/FormCard";

import { useGameRun } from "@/hooks/useGameRun";

import { Button, Card, Stack, Typography } from "@mui/material";
import { styled, useColorScheme } from "@mui/material/styles";

const StyledCard = styled(Card)({
  width: "100%",
  outline: 0,
});

const ScoreStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  justifyContent: "space-between",
  columnGap: theme.spacing(2),
  fontVariantNumeric: "tabular-nums",
}));

const ScoreTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledCanvas = styled("canvas")(({ theme }) => ({
  width: "100%",
  aspectRatio: GAME_ASPECT_RATIO,
  display: "block",
  color: theme.vars.palette.text.secondary,
  cursor: "pointer",
  touchAction: "manipulation",
  userSelect: "none",
  WebkitTapHighlightColor: "transparent",
}));

const StatusTypography = styled(Typography)({
  textAlign: "center",
});

interface GameRunnerProps {
  autoFocus?: boolean;
}

const GameRunner = ({ autoFocus = false }: GameRunnerProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<GameEngine>(null);

  const [{ best, score, status }, setSnapshot] = useState<GameSnapshot>({
    best: 0,
    score: 0,
    status: "loading",
  });

  const { colorScheme } = useColorScheme();

  const tGame = useTranslations("game");

  const { hasFailed, start, submit } = useGameRun();

  const handleStart = useEffectEvent(start);
  const handleOver = useEffectEvent(submit);

  useEffect(() => {
    if (!canvasRef.current) return;

    const game = createGame(canvasRef.current, {
      onChange: setSnapshot,
      onOver: (finalScore) => void handleOver(finalScore),
      onStart: () => handleStart(),
    });
    gameRef.current = game;

    const handleKeyDown = (event: KeyboardEvent) => {
      const { altKey, code, ctrlKey, metaKey, repeat, shiftKey, target } =
        event;
      const currentStatus = game.getStatus();

      if (currentStatus === "loading") return;
      if (
        code !== "Space" &&
        (code !== "ArrowUp" || currentStatus !== "running")
      )
        return;
      if (altKey || ctrlKey || metaKey || shiftKey) return;
      if (
        target !== document.body &&
        !cardRef.current?.contains(target as Node)
      )
        return;

      event.preventDefault();
      if (!repeat) game.act();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      game.destroy();
    };
  }, []);

  useEffect(() => {
    if (autoFocus) cardRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useEffect(() => {
    gameRef.current?.redraw();
  }, [colorScheme]);

  return (
    <StyledCard ref={cardRef} tabIndex={-1} variant="outlined">
      <StyledCardContent>
        <ScoreStack direction="row">
          <ScoreTypography color="primary" variant="subtitle1">
            {tGame("score", { score })}
          </ScoreTypography>
          <Typography color="textSecondary" variant="subtitle1">
            {tGame("best", { score: best })}
          </Typography>
        </ScoreStack>
        <StyledCanvas
          aria-label={tGame("canvas")}
          onClick={() => gameRef.current?.start()}
          onPointerDown={({ button }) => {
            if (button === 0) gameRef.current?.jump();
          }}
          ref={canvasRef}
          role="img"
        />
        <StatusTypography color="textSecondary" role="status" variant="body2">
          {tGame(`status.${status}`, { score })}
        </StatusTypography>
        {hasFailed && status === "over" && (
          <StatusTypography color="textSecondary" role="status" variant="body2">
            {tGame("leaderboard.notSubmitted")}
          </StatusTypography>
        )}
        <Button
          loading={status === "loading"}
          onClick={() => gameRef.current?.act()}
          onKeyUp={(event) => {
            if (event.code === "Space") event.preventDefault();
          }}
          variant="contained"
        >
          {tGame(`action.${status}`)}
        </Button>
      </StyledCardContent>
    </StyledCard>
  );
};

export default GameRunner;
