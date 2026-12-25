"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { QRCodeSVG } from "qrcode.react";

import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";
import ReferralCodeButton from "@/components/ReferralCodeButton";
import ReferralPrize from "@/components/ReferralPrize";

import { useRouter } from "@/i18n/navigation";

import { Share } from "@mui/icons-material";
import { Button, List, Stack, Typography } from "@mui/material";
import { styled, useTheme } from "@mui/material/styles";

import type { MyReferral } from "@/types/referrals";

import { referralHref } from "@/utils/referrals";
import { getSiteMeta } from "@/utils/siteMeta";

const QR_CODE_SIZE = 200;

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const CodeStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
}));

const CodeTypography = styled(BoldTypography)({
  letterSpacing: "0.15em",
  userSelect: "all",
});

const StyledList = styled(List)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
}));

const StatsStack = styled(Stack)({
  flexDirection: "row",
  textAlign: "center",

  "& > *": { flex: 1 },
});

interface MyReferralCardProps {
  isInvited: boolean;
  referral: MyReferral;
}

const MyReferralCard = ({ isInvited, referral }: MyReferralCardProps) => {
  const {
    code,
    monthlyRewardLimit,
    publicName,
    referredCount,
    referredCoupon,
    reward,
    rewardedCount,
    rewardedThisMonth,
  } = referral;

  const router = useRouter();

  const { enqueueSnackbar } = useSnackbar();

  const theme = useTheme();

  const tAuth = useTranslations("auth");

  const url = `${getSiteMeta().siteUrl}${referralHref(code)}`;

  const stats = [
    { label: tAuth("referral.stats.referred"), value: referredCount },
    { label: tAuth("referral.stats.rewarded"), value: rewardedCount },
    {
      label: tAuth("referral.stats.thisMonth"),
      value: `${rewardedThisMonth}/${monthlyRewardLimit}`,
    },
  ];

  const handleShare = async () => {
    // https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share
    try {
      if (navigator.share)
        return await navigator.share({
          text: tAuth("referral.share.text", { code }),
          url,
        });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }

    try {
      await navigator.clipboard.writeText(url);

      enqueueSnackbar(tAuth("referral.share.copied"), { variant: "success" });
    } catch {
      enqueueSnackbar(tAuth("referral.share.copyFailed"), {
        variant: "error",
      });
    }
  };

  return (
    <FormCard>
      <StyledCardHeader
        action={
          !isInvited && (
            <ReferralCodeButton
              onBind={() => router.push("/auth/coupons")}
              referral={referral}
            />
          )
        }
        title={
          <BoldTypography color="primary" variant="h6">
            {tAuth("referral.label")}
          </BoldTypography>
        }
      />
      <StyledCardContent>
        <CodeStack>
          {/* https://github.com/zpao/qrcode.react/tree/v4.2.0#qrcodesvg */}
          <QRCodeSVG
            bgColor={theme.palette.common.white}
            fgColor={theme.palette.common.black}
            marginSize={4}
            size={QR_CODE_SIZE}
            title={tAuth("referral.qrCode")}
            value={url}
          />
          <Stack>
            <Typography align="center" color="textSecondary" variant="body2">
              {tAuth("referral.myCode")}
            </Typography>
            <CodeTypography align="center" variant="h5">
              {code}
            </CodeTypography>
          </Stack>
          <Button
            onClick={handleShare}
            startIcon={<Share />}
            variant="contained"
          >
            {tAuth("referral.share.label")}
          </Button>
          <Typography align="center" color="textSecondary" variant="body2">
            {publicName
              ? tAuth("referral.publicName", { name: publicName })
              : tAuth("referral.publicNameHidden")}
          </Typography>
        </CodeStack>
        <StyledList disablePadding>
          <ReferralPrize
            label={tAuth("referral.friendPrize")}
            prize={{ coupon: referredCoupon, points: null }}
          />
          <ReferralPrize label={tAuth("referral.myPrize")} prize={reward} />
        </StyledList>
        <StatsStack>
          {stats.map(({ label, value }) => (
            <Stack key={label}>
              <BoldTypography variant="h6">{value}</BoldTypography>
              <Typography color="textSecondary" variant="caption">
                {label}
              </Typography>
            </Stack>
          ))}
        </StatsStack>
        <Typography color="textSecondary" variant="body2">
          {tAuth("referral.rules", { limit: monthlyRewardLimit })}
        </Typography>
      </StyledCardContent>
    </FormCard>
  );
};

export default MyReferralCard;
