"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";

import FormCard, {
  StyledCardActions,
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";
import LineVerificationButton from "@/components/LineVerificationButton";
import ReferralPrize from "@/components/ReferralPrize";

import { query } from "@/constants/query";

import { useSession } from "@/hooks/useSession";

import { useRouter } from "@/i18n/navigation";

import { Alert, Button, List, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  BindReferralDto,
  MyReferral,
  PublicReferral,
} from "@/types/referrals";

import { getErrorMessage } from "@/utils/errors";
import { sendRequest } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { referralHref } from "@/utils/referrals";

const TitleTypography = styled(Typography)({
  fontWeight: "bold",
});

interface InvitationProps {
  invitation: PublicReferral;
  mine?: MyReferral | null;
  redirectTo?: string;
}

const Invitation = ({
  invitation: { code, coupon, referrerName },
  mine,
  redirectTo,
}: InvitationProps) => {
  const [isBinding, setIsBinding] = useState(false);

  const session = useSession();

  const router = useRouter();

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");

  const authQuery = { [query.redirectTo]: referralHref(code, redirectTo) };

  const handleBind = async () => {
    setIsBinding(true);

    try {
      await sendRequest<null, BindReferralDto>()("/api/users/me/referral", {
        arg: { code },
      });

      enqueueSnackbar(tAuth("referral.bind.success"), { variant: "success" });

      router.replace(redirectTo ?? "/auth/coupons");
    } catch (error) {
      setIsBinding(false);

      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      router.refresh();
    }
  };

  return (
    <FormCard>
      <StyledCardHeader
        subheader={!session && tAuth("referral.invitation.description")}
        title={
          <TitleTypography color="primary" variant="h6">
            {referrerName
              ? tAuth("referral.invitation.title", { name: referrerName })
              : tAuth("referral.invitation.titleAnonymous")}
          </TitleTypography>
        }
      />
      <StyledCardContent>
        <List disablePadding>
          <ReferralPrize
            label={tAuth("referral.invitation.prize")}
            prize={{ coupon, points: null }}
          />
        </List>
        {session && !mine?.canBind && (
          <Alert severity="info">
            {tAuth("referral.invitation.ineligible")}
          </Alert>
        )}
        {mine?.canBind && mine.holdsNewCustomerOffer && (
          <Alert severity="info">{tAuth("coupons.oneNewCustomerOffer")}</Alert>
        )}
      </StyledCardContent>
      {!session ? (
        <StyledCardActions disableSpacing>
          <Button
            fullWidth
            href={getHref("/auth/sign-up", authQuery)}
            variant="contained"
          >
            {tAuth("referral.invitation.signUp")}
          </Button>
          <Button
            fullWidth
            href={getHref("/auth/sign-in", authQuery)}
            variant="outlined"
          >
            {tAuth("referral.invitation.signIn")}
          </Button>
        </StyledCardActions>
      ) : (
        mine?.canBind && (
          <StyledCardActions disableSpacing>
            {mine.verificationRequired ? (
              <LineVerificationButton
                fullWidth
                size="medium"
                variant="contained"
              >
                {tAuth("lineVerification.claim")}
              </LineVerificationButton>
            ) : (
              <Button
                fullWidth
                loading={isBinding}
                onClick={handleBind}
                variant="contained"
              >
                {tAuth("referral.bind.confirm")}
              </Button>
            )}
          </StyledCardActions>
        )
      )}
    </FormCard>
  );
};

export default Invitation;
