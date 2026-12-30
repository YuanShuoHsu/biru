"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import useSWR from "swr";
import useSWRImmutable from "swr/immutable";
import useSWRMutation from "swr/mutation";

import ErrorAlert from "@/components/ErrorAlert";
import FormCard, {
  StyledCardActions,
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";
import ListRadioGroup from "@/components/ListRadioGroup";
import RedeemableCoupons from "@/components/RedeemableCoupons";

import { useCouponLimits } from "@/hooks/useCouponLimits";
import { useCouponValue } from "@/hooks/useCouponValue";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useNewCustomerOffer } from "@/hooks/useNewCustomerOffer";

import {
  Alert,
  Button,
  CircularProgress,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  AvailableCoupon,
  UserCoupon,
  ValidateCouponDto,
  ValidateCouponResponse,
} from "@/types/coupons";
import type {
  ApproveTabletApprovalDto,
  TabletApproval as TabletApprovalResponse,
} from "@/types/memberBarcodes";
import type { PointsCoupon, RedeemPointsDto } from "@/types/points";

import { couponValidUntil } from "@/utils/couponValidity";
import { getErrorMessage } from "@/utils/errors";
import { type FetchError, sendRequest } from "@/utils/fetcher";

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const RowStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  justifyContent: "space-between",
}));

const StyledCircularProgress = styled(CircularProgress)({
  alignSelf: "center",
});

interface TabletApprovalProps {
  token: string;
}

const TabletApproval = ({ token }: TabletApprovalProps) => {
  const [chosenCoupon, setChosenCoupon] = useState<string | null>(null);
  const [isApproved, setIsApproved] = useState(false);

  const format = useFormatter();
  const couponLimits = useCouponLimits();
  const couponValue = useCouponValue();
  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const approvalUrl = `/api/users/me/tablet-approvals/${encodeURIComponent(token)}`;

  const {
    data: approval,
    error,
    mutate,
  } = useSWRImmutable<TabletApprovalResponse, FetchError>(approvalUrl, {
    onError: () => undefined,
    shouldRetryOnError: false,
  });

  const couponsUrl =
    approval && `/api/organizations/${approval.organizationSlug}/coupons`;

  const { data: coupons = [], mutate: mutateCoupons } = useSWR<
    AvailableCoupon[]
  >(couponsUrl ? `${couponsUrl}/available?lang=${locale}` : null);

  const newCustomerOffer = useNewCustomerOffer({
    cart: approval,
    isSignedIn: !!approval,
    organizationSlug: approval?.organizationSlug,
  });
  const couponCode = chosenCoupon ?? newCustomerOffer;

  const {
    data: discounted,
    error: couponError,
    isLoading: isValidatingCoupon,
  } = useSWR<ValidateCouponResponse, FetchError>(
    approval && couponCode
      ? [`${couponsUrl}/validate`, couponCode, approval.items, approval.mode]
      : null,
    ([url, code, items, mode]: [
      string,
      string,
      ValidateCouponDto["items"],
      ValidateCouponDto["mode"],
    ]) =>
      sendRequest<ValidateCouponResponse, ValidateCouponDto>()(url, {
        arg: { code, items, mode },
      }),
    { onError: () => undefined, shouldRetryOnError: false },
  );

  const {
    error: approveError,
    isMutating,
    trigger: approve,
  } = useSWRMutation(
    approvalUrl,
    sendRequest<null, ApproveTabletApprovalDto>(),
    { onError: () => undefined, revalidate: false },
  );

  const handleApprove = async () => {
    await approve({ couponCode: couponCode || undefined });
    setIsApproved(true);
  };

  const handleRedeem = async ({ code, id, pointsCost }: PointsCoupon) => {
    await sendRequest<UserCoupon, RedeemPointsDto>()(
      "/api/users/me/points/redeem",
      { arg: { couponId: id, pointsCost } },
    );
    await Promise.all([mutate(), mutateCoupons()]);
    setChosenCoupon(code);
  };

  if (isApproved)
    return <Alert severity="success">{tAuth("tabletApproval.approved")}</Alert>;

  if (error) {
    return error.status === 404 ? (
      <Alert severity="warning">{getErrorMessage(error)}</Alert>
    ) : (
      <ErrorAlert onRetry={() => mutate()} />
    );
  }

  if (!approval)
    return <StyledCircularProgress aria-label={tCommon("loading")} />;

  const { currency, lines, organizationName, tabletName, total } = approval;

  const couponOptions = coupons.map((coupon) => {
    const validUntil = couponValidUntil(coupon.validThrough, coupon.expiresAt);

    return {
      label: [couponValue(coupon), coupon.code].join(tCommon("middleDot")),
      secondary: [
        ...couponLimits(coupon),
        Number(coupon.minSubtotal) > 0 &&
          tOrder("checkout.coupon.minSubtotal", {
            amount: formatMoney(
              Number(coupon.minSubtotal),
              coupon.discountCurrency,
            ),
          }),
        validUntil &&
          tOrder("checkout.coupon.validUntil", {
            date: format.dateTime(validUntil, "dateTime"),
          }),
      ]
        .filter(Boolean)
        .join(tCommon("middleDot")),
      value: coupon.code,
    };
  });

  return (
    <FormCard>
      <StyledCardHeader
        subheader={tAuth("tabletApproval.description", {
          organization: organizationName,
          tablet: tabletName,
        })}
        title={
          <BoldTypography color="primary" variant="h6">
            {tAuth("tabletApproval.label")}
          </BoldTypography>
        }
      />
      <StyledCardContent>
        <Alert severity="info">{tAuth("tabletApproval.security")}</Alert>
        {lines.map(({ amount, name, quantity }, index) => (
          <RowStack direction="row" key={index}>
            <Typography variant="body2">
              {name} {tCommon("multiply")} {format.number(quantity)}
            </Typography>
            <Typography variant="body2">
              {formatMoney(Number(amount), currency)}
            </Typography>
          </RowStack>
        ))}
        <Divider />
        <RowStack direction="row">
          <Typography variant="subtitle2">{tCommon("total")}</Typography>
          <Typography variant="subtitle2">
            {formatMoney(Number(discounted?.total ?? total), currency)}
          </Typography>
        </RowStack>
        {!!couponOptions.length && (
          <ListRadioGroup
            error={!!couponError}
            helperText={couponError && getErrorMessage(couponError)}
            label={tOrder("checkout.coupon.label")}
            onChange={(_, value) => setChosenCoupon(value)}
            options={[
              { label: tAuth("tabletApproval.noCoupon"), value: "" },
              ...couponOptions,
            ]}
            value={couponCode}
          />
        )}
        <RedeemableCoupons
          coupons={approval.redeemableCoupons}
          onRedeem={handleRedeem}
          pointsBalance={approval.pointsBalance}
          validDays={approval.redeemedCouponValidDays}
        />
        {approveError && (
          <Alert severity="error">{getErrorMessage(approveError)}</Alert>
        )}
      </StyledCardContent>
      <StyledCardActions disableSpacing>
        <Button
          disabled={isValidatingCoupon || !!couponError}
          fullWidth
          loading={isMutating}
          onClick={() => handleApprove().catch(() => undefined)}
          variant="contained"
        >
          {tAuth("tabletApproval.approve")}
        </Button>
      </StyledCardActions>
    </FormCard>
  );
};

export default TabletApproval;
