"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Suspense } from "react";
import useSWR from "swr";

import { GAME_LEADERBOARD_URL } from "../constants";
import MyRank from "./MyRank";

import { StyledCardContent, StyledCardHeader } from "@/components/FormCard";
import LeaderboardList, { RankTypography } from "@/components/LeaderboardList";

import { useRoutes } from "@/hooks/useRoutes";

import { Button, Card, Skeleton, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { Leaderboard } from "@/types/leaderboards";

const IS_MAINTENANCE = process.env.NEXT_PUBLIC_MAINTENANCE === "true";

const StyledCard = styled(Card)({
  width: "100%",
});

const StyledSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(28),
}));

const GameLeaderboard = () => {
  const { data: leaderboard, error } = useSWR<Leaderboard>(
    GAME_LEADERBOARD_URL,
    { onError: () => undefined },
  );

  const format = useFormatter();

  const navItem = useRoutes();

  const tCommon = useTranslations("common");
  const tGame = useTranslations("game");
  const tLeaderboards = useTranslations("leaderboards");

  return (
    <StyledCard variant="outlined">
      <StyledCardHeader
        action={
          !IS_MAINTENANCE && (
            <Button
              href={`${navItem("/leaderboards").to ?? "/leaderboards"}?board=game`}
              size="small"
            >
              {tGame("leaderboard.view")}
            </Button>
          )
        }
        subheader={
          leaderboard &&
          [
            tLeaderboards("scope.brand"),
            format.dateTime(
              new Date(`${leaderboard.period}-01T00:00:00+08:00`),
              {
                month: "long",
                year: "numeric",
              },
            ),
          ].join(tCommon("middleDot"))
        }
        title={
          <RankTypography color="primary" variant="h6">
            {tLeaderboards("board.game")}
          </RankTypography>
        }
      />
      <StyledCardContent>
        {leaderboard ? (
          <>
            <Suspense>
              <MyRank canSignIn={!IS_MAINTENANCE} />
            </Suspense>
            <LeaderboardList leaderboard={leaderboard} />
          </>
        ) : error ? (
          <Typography color="textSecondary" variant="body2">
            {tGame("leaderboard.unavailable")}
          </Typography>
        ) : (
          <StyledSkeleton variant="rounded" />
        )}
      </StyledCardContent>
    </StyledCard>
  );
};

export default GameLeaderboard;
