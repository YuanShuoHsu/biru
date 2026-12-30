"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState, useTransition } from "react";

import FormCard, {
  StyledCardContent,
  StyledCardHeader,
  StyledListItem,
} from "@/components/FormCard";

import { useCouponLimits } from "@/hooks/useCouponLimits";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useRouter } from "@/i18n/navigation";

import { LocalOffer, Stars } from "@mui/icons-material";
import {
  Avatar,
  Button,
  Card,
  CardActions,
  Chip,
  DialogContentText,
  List,
  ListItemAvatar,
  ListItemText,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { MyPoints, PointsCoupon, RedeemPointsDto } from "@/types/points";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  backgroundColor: theme.vars.palette.primary.main,
}));

const StyledListItemText = styled(ListItemText)({
  "& .MuiListItemText-primary": {
    fontWeight: "bold",
  },
});

const StyledCardActions = styled(CardActions)(({ theme }) => ({
  padding: theme.spacing(2),
  justifyContent: "space-between",
}));

interface StoreProps {
  points: MyPoints;
}

const Store = ({ points }: StoreProps) => {
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [, startRefresh] = useTransition();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const couponLimits = useCouponLimits();

  const formatMoney = useFormatMoney();

  const router = useRouter();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");

  const coupons = points.redeemableCoupons;

  const handleRedeem = async (coupon: PointsCoupon) => {
    try {
      setRedeemingId(coupon.id);

      await fetcher("/api/users/me/points/redeem", {
        body: JSON.stringify({
          couponId: coupon.id,
          pointsCost: coupon.pointsCost,
        } satisfies RedeemPointsDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      enqueueSnackbar(tAuth("points.redeem.success", { code: coupon.code }), {
        variant: "success",
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      startRefresh(() => {
        setRedeemingId(null);
        router.refresh();
      });
    }
  };

  const handleRedeemDialog = (coupon: PointsCoupon) =>
    setDialog({
      content: (
        <DialogContentText>
          {tAuth.rich("points.redeem.confirmContentText", {
            bold: (chunks) => <strong>{chunks}</strong>,
            code: coupon.code,
            count: coupon.pointsCost,
            points: format.number(coupon.pointsCost),
          })}
        </DialogContentText>
      ),
      onConfirm: () => handleRedeem(coupon),
      open: true,
      title: tAuth("points.redeem.label"),
    });

  return (
    <FormCard>
      <StyledCardHeader
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("store.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <List disablePadding>
          <StyledListItem
            disablePadding
            secondaryAction={
              <StyledTypography color="primary" variant="h5">
                {tAuth("points.points", {
                  count: points.balance,
                  points: format.number(points.balance),
                })}
              </StyledTypography>
            }
          >
            <ListItemAvatar>
              <StyledAvatar>
                <Stars fontSize="small" />
              </StyledAvatar>
            </ListItemAvatar>
            <StyledListItemText
              primary={tAuth("points.balance")}
              slotProps={{ primary: { variant: "subtitle2" } }}
            />
          </StyledListItem>
        </List>
        {points.expiringSoon.map((expiring) => (
          <Typography
            color="textSecondary"
            key={expiring.expiresAt}
            variant="body2"
          >
            {tAuth("points.expiringSoon", {
              count: expiring.points,
              date: format.dateTime(new Date(expiring.expiresAt), "date"),
              points: format.number(expiring.points),
            })}
          </Typography>
        ))}
        <Typography color="textSecondary" variant="body2">
          {coupons.length === 0
            ? tAuth("points.redeemableEmpty")
            : tAuth("points.redeem.validity", {
                days: points.redeemedCouponValidDays,
              })}
        </Typography>
        {coupons.map((coupon) => (
          <Card key={coupon.id} variant="outlined">
            <StyledCardHeader
              action={
                <Chip
                  color="primary"
                  label={
                    coupon.discountType === "percentage"
                      ? `-${format.number(Number(coupon.discountValue))}%`
                      : `-${formatMoney(Number(coupon.discountValue), coupon.discountCurrency)}`
                  }
                  size="small"
                />
              }
              avatar={
                <StyledAvatar>
                  <LocalOffer fontSize="small" />
                </StyledAvatar>
              }
              slotProps={{
                subheader: { variant: "caption" },
                title: { variant: "subtitle2" },
              }}
              subheader={[
                coupon.applicableOrganizationNames?.length &&
                  tAuth("coupons.limitedToStores", {
                    stores: format.list(
                      coupon.applicableOrganizationNames,
                      "enumeration",
                    ),
                  }),
                ...couponLimits(coupon),
                Number(coupon.minSubtotal) > 0 &&
                  tAuth("coupons.minSubtotal", {
                    amount: formatMoney(
                      Number(coupon.minSubtotal),
                      coupon.discountCurrency,
                    ),
                  }),
                coupon.validThrough &&
                  tAuth("points.validUntil", {
                    date: format.dateTime(
                      new Date(coupon.validThrough),
                      "dateTime",
                    ),
                  }),
              ]
                .filter(Boolean)
                .join(tCommon("middleDot"))}
              title={coupon.code}
            />
            <StyledCardActions disableSpacing>
              <StyledTypography color="primary" variant="h5">
                {tAuth("points.points", {
                  count: coupon.pointsCost,
                  points: format.number(coupon.pointsCost),
                })}
              </StyledTypography>
              <Button
                disabled={(points?.balance || 0) < coupon.pointsCost}
                loading={redeemingId === coupon.id}
                onClick={() => handleRedeemDialog(coupon)}
                size="small"
                variant="contained"
              >
                {tAuth("points.redeem.label")}
              </Button>
            </StyledCardActions>
          </Card>
        ))}
      </StyledCardContent>
    </FormCard>
  );
};

export default Store;
