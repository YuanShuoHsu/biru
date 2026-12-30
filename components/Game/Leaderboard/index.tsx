"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import MyRank from "./MyRank";

import { StyledCardContent, StyledCardHeader } from "@/components/FormCard";
import { RankTypography } from "@/components/LeaderboardList";

import { useRoutes } from "@/hooks/useRoutes";

import { Button, Card } from "@mui/material";
import { styled } from "@mui/material/styles";

const IS_MAINTENANCE = process.env.NEXT_PUBLIC_MAINTENANCE === "true";

const StyledCard = styled(Card)({
  width: "100%",
});

const GameLeaderboard = () => {
  const navItem = useRoutes();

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
        subheader={tLeaderboards("gameHint")}
        title={
          <RankTypography color="primary" variant="h6">
            {tLeaderboards("board.game")}
          </RankTypography>
        }
      />
      <StyledCardContent>
        <Suspense>
          <MyRank canSignIn={!IS_MAINTENANCE} />
        </Suspense>
      </StyledCardContent>
    </StyledCard>
  );
};

export default GameLeaderboard;
