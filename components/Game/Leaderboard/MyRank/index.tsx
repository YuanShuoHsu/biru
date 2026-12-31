"use client";

import { useTranslations } from "next-intl";
import useSWR from "swr";

import { MY_LEADERBOARDS_URL } from "../../constants";

import { RankTypography } from "@/components/LeaderboardList";

import { useFormatLeaderboardValue } from "@/hooks/useFormatLeaderboardValue";
import { useRoutes } from "@/hooks/useRoutes";
import { useSession } from "@/hooks/useSession";

import { Login } from "@mui/icons-material";
import { Alert, Button, Skeleton, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyLeaderboardRank } from "@/types/leaderboards";

import { fetcher } from "@/utils/fetcher";

const StyledAlert = styled(Alert)({
  "& .MuiAlert-action": {
    flexShrink: 0,
  },
});

interface MyRankProps {
  canSignIn: boolean;
}

const MyRank = ({ canSignIn }: MyRankProps) => {
  const session = useSession();

  const { data: ranks, error } = useSWR<MyLeaderboardRank[]>(
    session ? [MY_LEADERBOARDS_URL, session.user.id] : null,
    ([url]: [string, string]) => fetcher<MyLeaderboardRank[]>(url),
    { onError: () => undefined },
  );

  const formatValue = useFormatLeaderboardValue();

  const navItem = useRoutes();

  const tCommon = useTranslations("common");
  const tGame = useTranslations("game");
  const tLeaderboards = useTranslations("leaderboards");

  if (!session)
    return canSignIn ? (
      <StyledAlert
        action={
          <Button
            color="inherit"
            href={navItem("/auth/sign-in").to ?? "/auth/sign-in"}
            size="small"
            startIcon={<Login />}
          >
            {navItem("/auth/sign-in").label}
          </Button>
        }
        role="status"
        severity="info"
      >
        {tGame("leaderboard.signIn")}
      </StyledAlert>
    ) : null;

  const mine = ranks?.find(({ board }) => board === "game");
  if (!mine)
    return error ? (
      <Typography color="textSecondary" variant="body2">
        {tGame("leaderboard.unavailable")}
      </Typography>
    ) : (
      <Typography variant="body2">
        <Skeleton />
      </Typography>
    );

  return (
    <RankTypography variant="body2">
      {[
        tGame("leaderboard.mine"),
        ...(mine.rank === null
          ? [tLeaderboards("mine.unranked")]
          : [
              tLeaderboards("rank", { rank: mine.rank }),
              formatValue("game", mine.value, mine.currency),
              tLeaderboards("mine.total", { total: mine.total }),
            ]),
      ].join(tCommon("middleDot"))}
    </RankTypography>
  );
};

export default MyRank;
