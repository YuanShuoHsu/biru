"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState, useTransition } from "react";

import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";
import LineVerificationButton from "@/components/LineVerificationButton";
import VoucherReminderChip from "@/components/VoucherReminderChip";

import { ORDER_MODE } from "@/constants/orderMode";

import { useCouponLimits } from "@/hooks/useCouponLimits";
import { useCouponValue } from "@/hooks/useCouponValue";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useRouter } from "@/i18n/navigation";

import { LocalOffer } from "@mui/icons-material";
import {
  Avatar,
  Button,
  Card,
  CardActions,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyClaimableCoupon, MyCoupon } from "@/types/coupons";

import { couponValidUntil } from "@/utils/couponValidity";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  backgroundColor: theme.vars.palette.primary.main,
}));

const StyledTitleStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const StyledCardActions = styled(CardActions)(({ theme }) => ({
  padding: theme.spacing(2),
  justifyContent: "space-between",
}));

interface CouponsProps {
  claimableCoupons: MyClaimableCoupon[];
  coupons: MyCoupon[];
}

const Coupons = ({ claimableCoupons, coupons }: CouponsProps) => {
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [, startRefresh] = useTransition();

  const format = useFormatter();

  const couponLimits = useCouponLimits();
  const couponValue = useCouponValue();

  const formatMoney = useFormatMoney();

  const router = useRouter();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");

  const handleClaim = async (coupon: MyClaimableCoupon) => {
    try {
      setClaimingId(coupon.id);

      await fetcher(`/api/users/me/coupons/${coupon.id}/claim`, {
        method: "POST",
      });

      enqueueSnackbar(tAuth("coupons.claim.success", { code: coupon.code }), {
        variant: "success",
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      startRefresh(() => {
        setClaimingId(null);
        router.refresh();
      });
    }
  };

  const sections: {
    items: (MyClaimableCoupon | MyCoupon)[];
    type: "claimable" | "label";
  }[] = [
    { items: claimableCoupons, type: "claimable" },
    { items: coupons, type: "label" },
  ];

  return (
    <>
      {sections.map(
        ({ items, type }) =>
          (type === "label" || items.length > 0) && (
            <FormCard key={type}>
              <StyledCardHeader
                title={
                  <StyledTypography color="primary" variant="h6">
                    {tAuth(`coupons.${type}`)}
                  </StyledTypography>
                }
              />
              <StyledCardContent>
                {items.length === 0 && (
                  <Typography color="textSecondary" variant="body2">
                    {tAuth("coupons.empty")}
                  </Typography>
                )}
                {items.map((item) => {
                  const coupon = "coupon" in item ? item.coupon : item;
                  const validUntil = couponValidUntil(
                    coupon.validThrough,
                    "expiresAt" in item ? item.expiresAt : null,
                  );
                  const upcomingFrom =
                    coupon.validFrom && new Date(coupon.validFrom) > new Date()
                      ? new Date(coupon.validFrom)
                      : null;

                  return (
                    <Card key={item.id} variant="outlined">
                      <StyledCardHeader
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
                          item.applicableOrganizationNames?.length &&
                            tAuth("coupons.limitedToStores", {
                              stores: format.list(
                                item.applicableOrganizationNames,
                                "enumeration",
                              ),
                            }),
                          ...couponLimits(coupon),
                          "verificationRequired" in item &&
                            item.verificationRequired &&
                            tAuth("lineVerification.limit"),
                          "source" in item &&
                            tAuth(`coupons.source.${item.source}`),
                          "source" in item &&
                            item.source === "spend" &&
                            !item.usedAt &&
                            tAuth("coupons.spendRevocable"),
                          "source" in item &&
                            item.source === "memberTier" &&
                            !item.usedAt &&
                            tAuth("coupons.memberTierRevocable"),
                          Number(coupon.minSubtotal) > 0 &&
                            tAuth("coupons.minSubtotal", {
                              amount: formatMoney(
                                Number(coupon.minSubtotal),
                                coupon.discountCurrency,
                              ),
                            }),
                          upcomingFrom &&
                            tAuth("coupons.validFrom", {
                              date: format.dateTime(upcomingFrom, "dateTime"),
                            }),
                          validUntil &&
                            tAuth("coupons.validUntil", {
                              date: format.dateTime(validUntil, "dateTime"),
                            }),
                        ]
                          .filter(Boolean)
                          .join(tCommon("middleDot"))}
                        title={
                          <StyledTitleStack direction="row">
                            <span>{coupon.code}</span>
                            {"coupon" in item && item.isNew && (
                              <VoucherReminderChip reminder="new" />
                            )}
                            {"coupon" in item && item.isExpiringSoon && (
                              <VoucherReminderChip reminder="expiringSoon" />
                            )}
                          </StyledTitleStack>
                        }
                      />
                      <StyledCardActions disableSpacing>
                        <StyledTypography color="primary" variant="h5">
                          {couponValue(coupon)}
                        </StyledTypography>
                        {"coupon" in item ? (
                          item.applicableOrganizationsClosed ||
                          item.heldByOrder ||
                          item.newCustomerRefusal ||
                          upcomingFrom ? (
                            <Button disabled size="small" variant="outlined">
                              {item.applicableOrganizationsClosed
                                ? tAuth("coupons.storesClosed")
                                : item.heldByOrder
                                  ? tAuth("coupons.heldByOrder")
                                  : item.newCustomerRefusal
                                    ? tAuth(
                                        `coupons.newCustomerRefusal.${item.newCustomerRefusal}`,
                                      )
                                    : tAuth("coupons.notYetValid")}
                            </Button>
                          ) : (
                            <Button
                              href={
                                item.applicableOrganizationSlugs?.length === 1
                                  ? `/order/${ORDER_MODE.Pickup}/${item.applicableOrganizationSlugs[0]}`
                                  : `/order/${ORDER_MODE.Pickup}`
                              }
                              size="small"
                              variant="outlined"
                            >
                              {tAuth("coupons.use")}
                            </Button>
                          )
                        ) : item.verificationRequired ? (
                          <LineVerificationButton variant="contained">
                            {tAuth("lineVerification.claim")}
                          </LineVerificationButton>
                        ) : (
                          <Button
                            loading={claimingId === item.id}
                            onClick={() => handleClaim(item)}
                            size="small"
                            variant="contained"
                          >
                            {tAuth("coupons.claim.label")}
                          </Button>
                        )}
                      </StyledCardActions>
                    </Card>
                  );
                })}
              </StyledCardContent>
            </FormCard>
          ),
      )}
    </>
  );
};

export default Coupons;
