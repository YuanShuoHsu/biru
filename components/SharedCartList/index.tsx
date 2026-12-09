"use client";

import { useTranslations } from "next-intl";
import { Fragment, useState } from "react";

import SharedCartItemRow from "./SharedCartItemRow";
import SharedCartRequestRow from "./SharedCartRequestRow";

import CustomizedAccordions from "@/components/CustomizedAccordions";
import SharedCartAvatar from "@/components/SharedCartAvatar";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";

import { PersonRemove } from "@mui/icons-material";
import {
  Alert,
  Box,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListSubheader,
  Stack,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import type {
  SharedCartParticipant,
  SharedCartResponse,
} from "@/types/sharedCarts";

import { calcCartItemAmount } from "@/utils/menus";
import { toCartItem } from "@/utils/sharedCarts";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const LabelTypography = styled(Typography)<TypographyProps>({
  flex: 1,
});

const AmountTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
});

const StyledBox = styled(Box)({
  flex: 1,
});

const StyledTypography = styled(Typography)<TypographyProps>(({ theme }) => ({
  padding: theme.spacing(0, 2, 2),
}));

interface SharedCartListProps {
  sharedCart: SharedCartResponse;
}

const SharedCartList = ({
  sharedCart: { code, items, me, participants, requests },
}: SharedCartListProps) => {
  const { menu } = useMenuStore((state) => state);
  const { setDialog } = useDialogStore((state) => state);

  const formatMoney = useFormatMoney();
  const { sendAction } = useSharedCartAction();

  const [noticed, setNoticed] = useState({ code, meId: me.id });
  if (noticed.meId !== me.id || (code && !noticed.code))
    setNoticed({ code, meId: me.id });

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  if (me.status === "pending")
    return <Alert severity="info">{tOrder("sharedCart.join.success")}</Alert>;

  const subtotal = items.reduce(
    (sum, item) => sum + calcCartItemAmount(menu, toCartItem(item)),
    0,
  );

  const handleRemove =
    ({ id, nickname }: SharedCartParticipant) =>
    () =>
      setDialog({
        contentText: tOrder("sharedCart.participants.removeConfirm", {
          nickname,
        }),
        onConfirm: () => sendAction("DELETE", `participants/${id}`),
        open: true,
        title: tOrder("sharedCart.participants.remove"),
      });

  return (
    <StyledStack>
      <Typography variant="h6">
        {tOrder("sharedCart.code.current", { code: code ?? "" })}
      </Typography>
      {noticed.meId === me.id && noticed.code !== code && (
        <Alert
          onClose={() => setNoticed({ code, meId: me.id })}
          severity="info"
        >
          {tOrder("sharedCart.codeChanged", { code: code ?? "" })}
        </Alert>
      )}
      {requests.length > 0 && (
        <List
          disablePadding
          subheader={
            <ListSubheader disableSticky>
              {tOrder("sharedCart.requests.title")}
            </ListSubheader>
          }
        >
          {requests.map((request) => (
            <SharedCartRequestRow key={request.id} request={request} />
          ))}
        </List>
      )}
      <CustomizedAccordions
        defaultExpanded
        elevation={0}
        summary={
          <>
            <LabelTypography component="span" variant="subtitle1">
              {tCommon("subtotal")}
            </LabelTypography>
            <AmountTypography color="primary" component="span" variant="h6">
              {formatMoney(subtotal, menu?.currency)}
            </AmountTypography>
            <StyledBox />
          </>
        }
      >
        <List disablePadding>
          {participants.map((participant, index) => {
            const { avatar, id, image, isMe, nickname } = participant;
            const participantItems = items.filter(
              ({ participantId }) => participantId === id,
            );

            return (
              <Fragment key={id}>
                {index > 0 && <Divider component="li" />}
                <ListItem
                  secondaryAction={
                    !isMe && (
                      <IconButton
                        aria-label={tOrder("sharedCart.participants.remove")}
                        edge="end"
                        onClick={handleRemove(participant)}
                      >
                        <PersonRemove />
                      </IconButton>
                    )
                  }
                >
                  <ListItemAvatar>
                    <SharedCartAvatar
                      avatar={avatar}
                      image={image}
                      nickname={nickname}
                    />
                  </ListItemAvatar>
                  <ListItemText
                    primary={nickname}
                    secondary={isMe && tOrder("sharedCart.participants.me")}
                  />
                </ListItem>
                {participantItems.length === 0 ? (
                  <StyledTypography color="textSecondary" component="li">
                    {tOrder("sharedCart.participants.empty")}
                  </StyledTypography>
                ) : (
                  participantItems.map((item, itemIndex) => (
                    <Fragment key={item.id}>
                      {itemIndex > 0 && <Divider component="li" />}
                      <SharedCartItemRow item={item} />
                    </Fragment>
                  ))
                )}
              </Fragment>
            );
          })}
        </List>
      </CustomizedAccordions>
    </StyledStack>
  );
};

export default SharedCartList;
