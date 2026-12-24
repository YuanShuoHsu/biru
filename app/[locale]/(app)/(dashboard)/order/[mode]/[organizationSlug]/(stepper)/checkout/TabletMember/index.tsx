"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";

import MemberBarcodeScanner from "./MemberBarcodeScanner";
import PhoneApproval from "./PhoneApproval";

import ErrorAlert from "@/components/ErrorAlert";
import {
  StyledListItemText,
  StyledOutlinedListItem,
} from "@/components/FormCard";

import { useCouponLimits } from "@/hooks/useCouponLimits";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useTabletMemberBenefits } from "@/hooks/useTabletMemberBenefits";

import { PhoneAndroid, QrCodeScanner } from "@mui/icons-material";
import {
  Alert,
  Button,
  DialogContentText,
  List,
  Stack,
  Typography,
} from "@mui/material";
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

const StyledList = styled(List)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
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

  const { enqueueSnackbar } = useSnackbar();

  const format = useFormatter();
  const couponLimits = useCouponLimits();
  const formatMoney = useFormatMoney();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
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

  const handleRedeemDialog = (
    grantId: string,
    { code, id, pointsCost }: PointsCoupon,
  ) =>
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
        await sendRequest<UserCoupon, RedeemPointsDto>()(
          `${memberGrantUrl(grantId)}/point-redemptions`,
          { arg: { couponId: id, pointsCost } },
        );
        await mutate();
        onCouponRedeem(code);
        enqueueSnackbar(tAuth("points.redeem.success", { code }), {
          variant: "success",
        });
      },
      open: true,
      title: tAuth("points.redeem.label"),
    });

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
        <Typography variant="body2">
          {tAuth("points.balance")}
          {tCommon("middleDot")}
          {tAuth("points.points", {
            count: benefits.pointsBalance,
            points: format.number(benefits.pointsBalance),
          })}
        </Typography>
      )}
      {!!benefits?.redeemableCoupons.length && (
        <StyledList disablePadding>
          {benefits.redeemableCoupons.map((coupon) => (
            <StyledOutlinedListItem
              key={coupon.id}
              secondaryAction={
                <Button
                  disabled={benefits.pointsBalance < coupon.pointsCost}
                  onClick={() => handleRedeemDialog(memberGrant.id, coupon)}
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
    </StyledStack>
  );
};

export default TabletMember;
