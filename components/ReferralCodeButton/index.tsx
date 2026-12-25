"use client";

import { useTranslations } from "next-intl";

import LineVerificationButton from "@/components/LineVerificationButton";
import ReferralCodeForm, {
  referralCodeFormId,
} from "@/components/ReferralCodeForm";

import { Diversity3 } from "@mui/icons-material";
import { Button } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { MyReferral } from "@/types/referrals";

interface ReferralCodeButtonProps {
  onBind: () => void;
  referral: MyReferral;
}

const ReferralCodeButton = ({ onBind, referral }: ReferralCodeButtonProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAuth = useTranslations("auth");

  if (!referral.canBind) return null;

  if (referral.verificationRequired)
    return (
      <LineVerificationButton variant="outlined">
        {tAuth("referral.bind.verify")}
      </LineVerificationButton>
    );

  const handleClick = () => {
    setDialog({
      confirmText: tAuth("referral.bind.confirm"),
      content: <ReferralCodeForm onBind={onBind} />,
      formId: referralCodeFormId,
      open: true,
      title: tAuth("referral.bind.label"),
    });
  };

  return (
    <Button
      onClick={handleClick}
      size="small"
      startIcon={<Diversity3 />}
      variant="outlined"
    >
      {tAuth("referral.bind.label")}
    </Button>
  );
};

export default ReferralCodeButton;
