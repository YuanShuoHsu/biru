"use client";

import { useTranslations } from "next-intl";

import Invitation from "./Invitation";
import MyReferralCard from "./MyReferral";

import { useSession } from "@/hooks/useSession";

import { Alert } from "@mui/material";

import type { MyReferral, PublicReferral } from "@/types/referrals";

interface ReferralProps {
  code: string;
  invitation?: PublicReferral;
  mine?: MyReferral | null;
  redirectTo?: string;
}

const Referral = ({ code, invitation, mine, redirectTo }: ReferralProps) => {
  const session = useSession();

  const tAuth = useTranslations("auth");

  return (
    <>
      {code &&
        (invitation ? (
          invitation.code !== mine?.code && (
            <Invitation
              invitation={invitation}
              mine={mine}
              redirectTo={redirectTo}
            />
          )
        ) : (
          <Alert severity="warning">
            {tAuth("referral.invitation.invalid")}
          </Alert>
        ))}
      {mine ? (
        <MyReferralCard isInvited={!!invitation} referral={mine} />
      ) : (
        session && (
          <Alert severity="info">{tAuth("referral.unavailable")}</Alert>
        )
      )}
    </>
  );
};

export default Referral;
