"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import SharedCartAvatar from "@/components/SharedCartAvatar";
import SharedCartShare from "@/components/SharedCartShare";

import { useSharedCartDialog } from "@/hooks/useSharedCartDialog";

import { Edit, Logout, MoreVert, Share } from "@mui/icons-material";
import {
  AvatarGroup,
  Button,
  Card,
  CardHeader,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
  avatarClasses,
  cardHeaderClasses,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { SharedCartResponse } from "@/types/sharedCarts";

const StyledCard = styled(Card)({
  width: "100%",
});

const StyledCardHeader = styled(CardHeader)(({ theme }) => ({
  gap: theme.spacing(1),
  padding: theme.spacing(1.5),

  [`& .${cardHeaderClasses.avatar}`]: {
    margin: 0,
  },

  [`& .${cardHeaderClasses.content}`]: {
    minWidth: 0,
  },

  [`& .${cardHeaderClasses.action}`]: {
    alignSelf: "center",
    display: "flex",
    alignItems: "center",
    margin: 0,
  },
}));

const AvatarButton = styled(IconButton)({
  padding: 0,
});

const CodeStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(0.5),
}));

const StyledAvatarGroup = styled(AvatarGroup)(({ theme }) => ({
  [`& .${avatarClasses.root}`]: {
    width: theme.spacing(3),
    height: theme.spacing(3),
    fontSize: theme.typography.caption.fontSize,
  },
}));

interface SharedCartCardProps {
  onLeave: () => void;
  sharedCart: SharedCartResponse;
}

const SharedCartCard = ({ onLeave, sharedCart }: SharedCartCardProps) => {
  const { code, me, participants } = sharedCart;

  const { setDialog } = useDialogStore((state) => state);

  const openSharedCartDialog = useSharedCartDialog();

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const tDialog = useTranslations("dialog");
  const tOrder = useTranslations("order");

  const others = participants.filter(({ isMe }) => !isMe);
  const image = participants.find(({ isMe }) => isMe)?.image;

  const handleEditProfile = () =>
    openSharedCartDialog("profile", {
      avatar: me.avatar,
      nickname: me.anonymous ? "" : me.nickname,
    });

  const handleShare = () =>
    setDialog({
      cancelText: tDialog("close"),
      content: <SharedCartShare />,
      open: true,
      showConfirm: false,
      title: tOrder("sharedCart.share.title"),
    });

  const handleSelect = (action: () => void) => () => {
    setAnchorEl(null);
    action();
  };

  return (
    <StyledCard
      aria-label={tOrder("sharedCart.label")}
      role="region"
      variant="outlined"
    >
      <StyledCardHeader
        action={
          <>
            <Button
              onClick={handleShare}
              size="small"
              startIcon={<Share />}
              variant="outlined"
            >
              {tOrder("sharedCart.share.title")}
            </Button>
            <IconButton
              aria-haspopup="menu"
              aria-label={tOrder("sharedCart.more")}
              edge="end"
              onClick={(event) => setAnchorEl(event.currentTarget)}
            >
              <MoreVert />
            </IconButton>
          </>
        }
        avatar={
          <Tooltip title={tOrder("sharedCart.profile.title")}>
            <AvatarButton
              aria-label={tOrder("sharedCart.profile.title")}
              onClick={handleEditProfile}
            >
              <SharedCartAvatar
                avatar={me.avatar}
                image={image}
                nickname={me.nickname}
              />
            </AvatarButton>
          </Tooltip>
        }
        disableTypography
        subheader={
          <CodeStack direction="row">
            {code && (
              <Typography color="textSecondary" variant="body2">
                {tOrder("sharedCart.code.current", { code })}
              </Typography>
            )}
            {others.length > 0 && (
              <StyledAvatarGroup max={3}>
                {others.map(({ avatar, id, image, nickname }) => (
                  <SharedCartAvatar
                    avatar={avatar}
                    image={image}
                    key={id}
                    nickname={nickname}
                  />
                ))}
              </StyledAvatarGroup>
            )}
          </CodeStack>
        }
        title={
          <Typography noWrap variant="subtitle2">
            {me.nickname}
          </Typography>
        }
      />
      <Menu
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        open={!!anchorEl}
      >
        <MenuItem onClick={handleSelect(handleEditProfile)}>
          <ListItemIcon>
            <Edit fontSize="small" />
          </ListItemIcon>
          {tOrder("sharedCart.profile.title")}
        </MenuItem>
        <MenuItem onClick={handleSelect(onLeave)}>
          <ListItemIcon>
            <Logout fontSize="small" />
          </ListItemIcon>
          {tOrder("sharedCart.leave.title")}
        </MenuItem>
      </Menu>
    </StyledCard>
  );
};

export default SharedCartCard;
