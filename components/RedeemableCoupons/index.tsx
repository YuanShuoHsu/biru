"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";

import {
  StyledListItemText,
  StyledOutlinedListItem,
} from "@/components/FormCard";

import { useCouponLimits } from "@/hooks/useCouponLimits";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Button, DialogContentText, List, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { PointsCoupon } from "@/types/points";

const StyledList = styled(List)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
}));

interface RedeemableCouponsProps {
  coupons: PointsCoupon[];
  onRedeem: (coupon: PointsCoupon) => Promise<void>;
  pointsBalance: number;
  validDays: number;
}

const RedeemableCoupons = ({
  coupons,
  onRedeem,
  pointsBalance,
  validDays,
}: RedeemableCouponsProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const { enqueueSnackbar } = useSnackbar();

  const format = useFormatter();
  const couponLimits = useCouponLimits();
  const formatMoney = useFormatMoney();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const handleRedeemDialog = (coupon: PointsCoupon) => {
    const { code, pointsCost } = coupon;

    setDialog({
      content: (
        <DialogContentText>
          {tAuth.rich("points.redeem.confirmContentText", {
            bold: (chunks) => <strong>{chunks}</strong>,
            code,
            count: pointsCost,
            points: format.number(pointsCost),
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        await onRedeem(coupon);
        enqueueSnackbar(tAuth("points.redeem.success", { code }), {
          variant: "success",
        });
      },
      open: true,
      title: tAuth("points.redeem.label"),
    });
  };

  return (
    <>
      <Typography variant="body2">
        {tAuth("points.balance")}
        {tCommon("middleDot")}
        {tAuth("points.points", {
          count: pointsBalance,
          points: format.number(pointsBalance),
        })}
      </Typography>
      {!!coupons.length && (
        <StyledList
          disablePadding
          subheader={
            <Typography color="textSecondary" variant="body2">
              {tAuth("points.redeem.validity", { days: validDays })}
            </Typography>
          }
        >
          {coupons.map((coupon) => (
            <StyledOutlinedListItem
              key={coupon.id}
              secondaryAction={
                <Button
                  disabled={pointsBalance < coupon.pointsCost}
                  onClick={() => handleRedeemDialog(coupon)}
                  size="small"
                  variant="contained"
                >
                  {tAuth("points.redeem.label")}
                </Button>
              }
            >
              <StyledListItemText
                primary={[
                  coupon.discountType === "percentage"
                    ? `-${format.number(Number(coupon.discountValue))}%`
                    : `-${formatMoney(Number(coupon.discountValue), coupon.discountCurrency)}`,
                  coupon.code,
                ].join(tCommon("middleDot"))}
                secondary={[
                  tAuth("points.points", {
                    count: coupon.pointsCost,
                    points: format.number(coupon.pointsCost),
                  }),
                  ...couponLimits(coupon),
                  Number(coupon.minSubtotal) > 0 &&
                    tOrder("checkout.coupon.minSubtotal", {
                      amount: formatMoney(
                        Number(coupon.minSubtotal),
                        coupon.discountCurrency,
                      ),
                    }),
                ]
                  .filter(Boolean)
                  .join(tCommon("middleDot"))}
              />
            </StyledOutlinedListItem>
          ))}
        </StyledList>
      )}
    </>
  );
};

export default RedeemableCoupons;
