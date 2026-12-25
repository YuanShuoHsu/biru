"use client";

import { useTranslations } from "next-intl";

import { StyledOutlinedListItem } from "@/components/FormCard";

import { useCouponLimits } from "@/hooks/useCouponLimits";
import { useCouponValue } from "@/hooks/useCouponValue";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { ListItemText, Typography } from "@mui/material";

import type { MyReferral } from "@/types/referrals";

interface ReferralPrizeProps {
  label: string;
  prize: MyReferral["reward"];
}

const ReferralPrize = ({
  label,
  prize: { coupon, points },
}: ReferralPrizeProps) => {
  const couponLimits = useCouponLimits();
  const couponValue = useCouponValue();

  const formatMoney = useFormatMoney();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");

  return (
    <StyledOutlinedListItem
      secondaryAction={
        <Typography color="primary" variant="h6">
          {coupon
            ? couponValue(coupon)
            : tAuth("points.points", { points: points ?? 0 })}
        </Typography>
      }
    >
      <ListItemText
        primary={label}
        secondary={
          coupon &&
          [
            tAuth("coupons.label"),
            ...couponLimits(coupon),
            Number(coupon.minSubtotal) > 0 &&
              tAuth("coupons.minSubtotal", {
                amount: formatMoney(
                  Number(coupon.minSubtotal),
                  coupon.discountCurrency,
                ),
              }),
          ]
            .filter(Boolean)
            .join(tCommon("middleDot"))
        }
      />
    </StyledOutlinedListItem>
  );
};

export default ReferralPrize;
