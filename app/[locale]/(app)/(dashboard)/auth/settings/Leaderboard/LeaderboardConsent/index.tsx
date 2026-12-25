"use client";

import { useTranslations } from "next-intl";

import {
  AccountCircle,
  Badge,
  EmojiEvents,
  Numbers,
  Paid,
} from "@mui/icons-material";
import {
  DialogContentText,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stack,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { LeaderboardDisplay } from "@/types/leaderboards";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

interface LeaderboardConsentProps {
  display: Exclude<LeaderboardDisplay, "anonymous">;
  maskedName: string;
  memberAvatar: boolean;
  nickname: string;
}

const LeaderboardConsent = ({
  display,
  maskedName,
  memberAvatar,
  nickname,
}: LeaderboardConsentProps) => {
  const tAuth = useTranslations("auth");

  const items = [
    {
      icon: <Badge />,
      text:
        display === "name"
          ? tAuth("settings.leaderboard.consent.name", { maskedName })
          : tAuth("settings.leaderboard.consent.nickname", { nickname }),
    },
    {
      icon: <AccountCircle />,
      text: memberAvatar
        ? tAuth("settings.leaderboard.consent.memberAvatar")
        : tAuth("settings.leaderboard.consent.genericAvatar"),
    },
    {
      icon: <EmojiEvents />,
      text: tAuth("settings.leaderboard.consent.rank"),
    },
    {
      icon: <Paid />,
      text: tAuth("settings.leaderboard.consent.value"),
    },
    {
      icon: <Numbers />,
      text: tAuth("settings.leaderboard.consent.serial"),
    },
  ];

  return (
    <StyledStack>
      <DialogContentText>
        {tAuth("settings.leaderboard.consent.intro")}
      </DialogContentText>
      <List dense disablePadding>
        {items.map(({ icon, text }) => (
          <ListItem disableGutters key={text}>
            <ListItemIcon>{icon}</ListItemIcon>
            <ListItemText primary={text} />
          </ListItem>
        ))}
      </List>
      <DialogContentText>
        {tAuth("settings.leaderboard.consent.scope")}
      </DialogContentText>
      <DialogContentText>
        {tAuth("settings.leaderboard.consent.revoke")}
      </DialogContentText>
    </StyledStack>
  );
};

export default LeaderboardConsent;
