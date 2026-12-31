"use client";

import { useTranslations } from "next-intl";
import { Fragment, useState } from "react";

import SharedCartItemRow from "./SharedCartItemRow";
import SharedCartRequestRow from "./SharedCartRequestRow";

import CustomizedAccordions from "@/components/CustomizedAccordions";
import SharedCartAvatar from "@/components/SharedCartAvatar";
import SharedCartPaymentAlert from "@/components/SharedCartPaymentAlert";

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

import type { ValidateCouponResponse } from "@/types/coupons";
import type {
  SharedCartParticipant,
  SharedCartResponse,
} from "@/types/sharedCarts";

import { getCheckoutHolder } from "@/utils/sharedCarts";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const LabelTypography = styled(Typography)<TypographyProps>({
  flex: 1,
});

const AmountStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

const OriginalPriceTypography = styled(Typography)({
  fontWeight: "bold",
  textDecoration: "line-through",
});

const AmountTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
});

const StyledBox = styled(Box)({
  flex: 1,
});

const StyledListItemText = styled(ListItemText)({
  wordBreak: "break-word",
});

const StyledTypography = styled(Typography)<TypographyProps>(({ theme }) => ({
  padding: theme.spacing(0, 2, 2),
}));

interface SharedCartListProps {
  compact?: boolean;
  coupon?: ValidateCouponResponse | null;
  sharedCart: SharedCartResponse;
}

const SharedCartList = ({
  compact = false,
  coupon,
  sharedCart,
}: SharedCartListProps) => {
  const { code, items, me, participants, priceCurrency, requests, subtotal } =
    sharedCart;

  const { setDialog } = useDialogStore((state) => state);

  const formatMoney = useFormatMoney();
  const { sendAction } = useSharedCartAction();

  const [noticed, setNoticed] = useState({ code, meId: me.id });
  if (noticed.meId !== me.id || (code && !noticed.code))
    setNoticed({ code, meId: me.id });

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const checkoutHolder = getCheckoutHolder(sharedCart);
  const isLocked = !!checkoutHolder && !checkoutHolder.isMe;

  if (me.status === "pending")
    return <Alert severity="info">{tOrder("sharedCart.join.success")}</Alert>;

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
      {noticed.meId === me.id && noticed.code !== code && (
        <Alert
          onClose={() => setNoticed({ code, meId: me.id })}
          severity="info"
        >
          {tOrder("sharedCart.codeChanged", { code: code ?? "" })}
        </Alert>
      )}
      {compact && <SharedCartPaymentAlert sharedCart={sharedCart} />}
      {isLocked && (
        <Alert severity="warning">
          {tOrder("sharedCart.checkoutLocked", {
            nickname: checkoutHolder.nickname,
          })}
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
            <SharedCartRequestRow
              key={request.id}
              locked={isLocked}
              request={request}
            />
          ))}
        </List>
      )}
      <CustomizedAccordions
        defaultExpanded
        elevation={0}
        summary={
          <>
            <LabelTypography component="span" variant="subtitle1">
              {tCommon("total")}
            </LabelTypography>
            <AmountStack direction="row">
              {coupon && (
                <OriginalPriceTypography color="textDisabled" variant="caption">
                  {formatMoney(Number(subtotal), priceCurrency)}
                </OriginalPriceTypography>
              )}
              <AmountTypography color="primary" component="span" variant="h6">
                {formatMoney(Number(coupon?.total ?? subtotal), priceCurrency)}
              </AmountTypography>
            </AmountStack>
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
                        disabled={isLocked}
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
                  <StyledListItemText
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
                      <SharedCartItemRow
                        compact={compact}
                        item={item}
                        locked={isLocked}
                        priceCurrency={priceCurrency}
                      />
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
