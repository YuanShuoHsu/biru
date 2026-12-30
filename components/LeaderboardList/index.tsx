"use client";

import { useTranslations } from "next-intl";

import { StyledListItem } from "@/components/FormCard";

import { useFormatLeaderboardValue } from "@/hooks/useFormatLeaderboardValue";

import { EmojiEvents } from "@mui/icons-material";
import {
  Avatar,
  List,
  ListItemAvatar,
  ListItemText,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { Leaderboard } from "@/types/leaderboards";

export const RankListItem = styled(StyledListItem)({
  paddingRight: 0,
});

export const NameListItemText = styled(ListItemText)({
  overflowWrap: "anywhere",
});

export const RankAvatar = styled(Avatar)(({ theme }) => ({
  backgroundColor: theme.vars.palette.primary.main,
}));

export const RankTypography = styled(Typography)({
  fontWeight: "bold",
});

interface LeaderboardListProps {
  leaderboard: Leaderboard;
}

const LeaderboardList = ({
  leaderboard: { board, currency, data, total },
}: LeaderboardListProps) => {
  const formatValue = useFormatLeaderboardValue();

  const tCommon = useTranslations("common");
  const tLeaderboards = useTranslations("leaderboards");

  if (total === 0)
    return (
      <Typography color="textSecondary" variant="body2">
        {tLeaderboards("empty")}
      </Typography>
    );

  return (
    <List disablePadding>
      {data.map(({ imageUrl, name, rank, serial, value }, index) => (
        <RankListItem
          disableGutters
          key={index}
          secondaryAction={
            <RankTypography color="primary" variant="subtitle1">
              {formatValue(board, value, currency)}
            </RankTypography>
          }
        >
          <ListItemAvatar>
            <RankAvatar alt="" src={imageUrl ?? undefined}>
              {rank <= 3 ? <EmojiEvents fontSize="small" /> : rank}
            </RankAvatar>
          </ListItemAvatar>
          <NameListItemText
            primary={name ?? tLeaderboards("anonymous")}
            secondary={[
              tLeaderboards("rank", { rank }),
              ...(serial === null ? [] : [tLeaderboards("serial", { serial })]),
            ].join(tCommon("middleDot"))}
          />
        </RankListItem>
      ))}
    </List>
  );
};

export default LeaderboardList;
