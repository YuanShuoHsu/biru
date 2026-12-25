"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import useSWR from "swr";

import EditLeaderboardProfile, {
  editLeaderboardProfileFormId,
} from "./EditLeaderboardProfile";

import ErrorAlert from "@/components/ErrorAlert";
import FormCard, {
  StyledCardContent,
  StyledCardHeader,
  StyledListItemText,
  StyledStackedListItem,
} from "@/components/FormCard";

import { useSession } from "@/hooks/useSession";

import { Edit, EmojiEvents, Person } from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Button,
  ListItemAvatar,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  LeaderboardProfile,
  UpdateLeaderboardProfileDto,
} from "@/types/leaderboards";

import { type FetchError, fetcher, sendRequest } from "@/utils/fetcher";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  backgroundColor: theme.vars.palette.primary.main,
}));

const leaderboardProfileUrl = "/api/users/me/leaderboard-profile";

export const isLeaderboardProfileKey = (key: unknown) =>
  Array.isArray(key) && key[0] === leaderboardProfileUrl;

const moderationStatusOf = ({
  display,
  nameModerationStatus,
  nicknameModerationStatus,
}: LeaderboardProfile) => {
  if (display === "name") return nameModerationStatus;
  if (display === "nickname") return nicknameModerationStatus;

  return "passed";
};

const Leaderboard = () => {
  const session = useSession();
  const { setDialog } = useDialogStore((state) => state);

  const {
    data: profile,
    error,
    mutate,
  } = useSWR<LeaderboardProfile, FetchError>(
    session ? [leaderboardProfileUrl, session.user.id] : null,
    ([url]: [string, string]) => fetcher<LeaderboardProfile>(url),
  );

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");
  const tLeaderboards = useTranslations("leaderboards");

  const handleSave = async (body: UpdateLeaderboardProfileDto) => {
    const updated = await sendRequest<
      LeaderboardProfile,
      UpdateLeaderboardProfileDto
    >({ method: "PATCH" })(leaderboardProfileUrl, { arg: body });

    await mutate(updated, { revalidate: false });

    if (moderationStatusOf(updated) === "rejected") {
      enqueueSnackbar(
        tAuth("settings.leaderboard.moderation.rejected", {
          display: updated.display,
        }),
        { variant: "warning" },
      );
      return;
    }

    enqueueSnackbar(tAuth("settings.leaderboard.success"), {
      variant: "success",
    });
  };

  const handleEditDialog = (current: LeaderboardProfile) =>
    setDialog({
      confirmText: tAuth("settings.saveChanges"),
      content: <EditLeaderboardProfile onSave={handleSave} profile={current} />,
      formId: editLeaderboardProfileFormId,
      open: true,
      title: tAuth("settings.leaderboard.edit"),
    });

  const moderationStatus = profile && moderationStatusOf(profile);

  return (
    <FormCard>
      <StyledCardHeader
        avatar={<EmojiEvents color="primary" />}
        subheader={tAuth("settings.leaderboard.subtitle")}
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("settings.leaderboard.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        {error && <ErrorAlert onRetry={() => mutate()} />}
        {profile && (
          <StyledStackedListItem
            disablePadding
            secondaryAction={
              <Button
                onClick={() => handleEditDialog(profile)}
                size="small"
                startIcon={<Edit />}
                variant="outlined"
              >
                {tAuth("settings.leaderboard.edit")}
              </Button>
            }
          >
            <ListItemAvatar>
              <StyledAvatar src={profile.shown.imageUrl ?? undefined}>
                <Person />
              </StyledAvatar>
            </ListItemAvatar>
            <StyledListItemText
              primary={profile.shown.name ?? tLeaderboards("anonymous")}
              secondary={tAuth("settings.leaderboard.current", {
                display: tAuth(
                  `settings.leaderboard.display.${profile.display}.label`,
                ),
              })}
              slotProps={{ secondary: { variant: "caption" } }}
            />
          </StyledStackedListItem>
        )}
        {profile && moderationStatus && moderationStatus !== "passed" && (
          <Alert
            severity={moderationStatus === "rejected" ? "warning" : "info"}
          >
            {tAuth(`settings.leaderboard.moderation.${moderationStatus}`, {
              display: profile.display,
            })}
          </Alert>
        )}
      </StyledCardContent>
    </FormCard>
  );
};

export default Leaderboard;
