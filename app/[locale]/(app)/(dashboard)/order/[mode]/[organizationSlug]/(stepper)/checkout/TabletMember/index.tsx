"use client";

import { useTranslations } from "next-intl";

import MemberBarcodeScanner from "./MemberBarcodeScanner";
import PhoneApproval from "./PhoneApproval";

import ErrorAlert from "@/components/ErrorAlert";
import RedeemableCoupons from "@/components/RedeemableCoupons";

import { useTabletMemberBenefits } from "@/hooks/useTabletMemberBenefits";

import { PhoneAndroid, QrCodeScanner } from "@mui/icons-material";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { UserCoupon } from "@/types/coupons";
import type {
  MemberGrantCart,
  RedeemMemberBarcodeDto,
  TabletMemberGrant,
} from "@/types/memberBarcodes";
import type { PointsCoupon, RedeemPointsDto } from "@/types/points";

import { sendRequest } from "@/utils/fetcher";
import {
  MEMBER_BARCODE_REDEMPTIONS_URL,
  memberGrantUrl,
} from "@/utils/tabletMember";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

interface TabletMemberProps {
  cart: MemberGrantCart;
  isApprovedOnPhone: boolean;
  isCartChanged: boolean;
  memberGrant: TabletMemberGrant | null;
  onApprove: (
    memberGrant: TabletMemberGrant,
    couponCode: string | null,
  ) => void;
  onChange: (memberGrant: TabletMemberGrant | null) => void;
  onCouponRedeem: (code: string) => void;
}

const TabletMember = ({
  cart,
  isApprovedOnPhone,
  isCartChanged,
  memberGrant,
  onApprove,
  onChange,
  onCouponRedeem,
}: TabletMemberProps) => {
  const {
    data: benefits,
    error,
    mutate,
  } = useTabletMemberBenefits(isApprovedOnPhone ? undefined : memberGrant?.id);

  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrder = useTranslations("order");

  const handleScan = async (token: string) => {
    onChange(
      await sendRequest<TabletMemberGrant, RedeemMemberBarcodeDto>()(
        MEMBER_BARCODE_REDEMPTIONS_URL,
        { arg: { ...cart, token } },
      ),
    );
    closeDialog();
  };

  const handleScanDialog = () =>
    setDialog({
      content: <MemberBarcodeScanner onScan={handleScan} />,
      open: true,
      showConfirm: false,
      title: tOrder("checkout.tabletMember.scan"),
    });

  const handleApprovalDialog = () =>
    setDialog({
      content: (
        <PhoneApproval
          cart={cart}
          onApprove={(memberGrant, couponCode) => {
            onApprove(memberGrant, couponCode);
            closeDialog();
          }}
          requestId={crypto.randomUUID()}
        />
      ),
      open: true,
      showConfirm: false,
      title: tOrder("checkout.tabletMember.approveOnPhone"),
    });

  const handleRedeem = async (
    grantId: string,
    { code, id, pointsCost }: PointsCoupon,
  ) => {
    await sendRequest<UserCoupon, RedeemPointsDto>()(
      `${memberGrantUrl(grantId)}/point-redemptions`,
      { arg: { couponId: id, pointsCost } },
    );
    await mutate();
    onCouponRedeem(code);
  };

  if (!memberGrant)
    return (
      <StyledStack>
        {isCartChanged && (
          <Alert severity="info">
            {tOrder("checkout.tabletMember.cartChanged")}
          </Alert>
        )}
        <Button
          disabled={!cart.items.length}
          fullWidth
          onClick={handleScanDialog}
          startIcon={<QrCodeScanner />}
          variant="outlined"
        >
          {tOrder("checkout.tabletMember.scan")}
        </Button>
        <Button
          disabled={!cart.items.length}
          fullWidth
          onClick={handleApprovalDialog}
          startIcon={<PhoneAndroid />}
          variant="outlined"
        >
          {tOrder("checkout.tabletMember.approveOnPhone")}
        </Button>
        <Typography color="textSecondary" variant="caption">
          {tOrder("checkout.tabletMember.description")}
        </Typography>
      </StyledStack>
    );

  return (
    <StyledStack>
      <Alert
        action={
          <Button color="inherit" onClick={() => onChange(null)} size="small">
            {tOrder("checkout.tabletMember.remove")}
          </Button>
        }
        severity="success"
      >
        {tOrder("checkout.tabletMember.confirmed", {
          name: memberGrant.memberName,
        })}
      </Alert>
      {error && <ErrorAlert onRetry={() => mutate()} />}
      {benefits && (
        <RedeemableCoupons
          coupons={benefits.redeemableCoupons}
          onRedeem={(coupon) => handleRedeem(memberGrant.id, coupon)}
          pointsBalance={benefits.pointsBalance}
          validDays={benefits.redeemedCouponValidDays}
        />
      )}
    </StyledStack>
  );
};

export default TabletMember;
