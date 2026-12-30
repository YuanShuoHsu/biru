"use client";

import { useFormatter, useTranslations } from "next-intl";

import TierLadder from "./TierLadder";
import TierProgress from "./TierProgress";

import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { WorkspacePremium } from "@mui/icons-material";
import { Avatar, Divider, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyMemberTier } from "@/types/points";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  width: theme.spacing(7),
  height: theme.spacing(7),
  backgroundColor: theme.vars.palette.primary.main,
}));

interface MemberTierProps {
  memberTier: MyMemberTier;
}

const MemberTier = ({ memberTier }: MemberTierProps) => {
  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const tAuth = useTranslations("auth");

  const {
    currency,
    expiresAt,
    gifts,
    name,
    nextTierGift,
    nextTierName,
    pointsToNextTier,
    pointsToRetain,
    qualifyingPoints,
    renewalDiscount,
    tier,
  } = memberTier;

  const amount = formatMoney(renewalDiscount, currency);
  const currentGift = gifts.find((gift) => gift.tier === tier);
  const expiryDate = expiresAt && format.dateTime(new Date(expiresAt), "date");

  return (
    <FormCard>
      <StyledCardHeader
        avatar={
          <StyledAvatar>
            <WorkspacePremium fontSize="large" />
          </StyledAvatar>
        }
        subheader={tAuth("memberTier.current")}
        title={
          <StyledTypography color="primary" variant="h5">
            {name}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <TierLadder memberTier={memberTier} />
        {currentGift && expiryDate && pointsToRetain !== null && (
          <>
            <Divider flexItem />
            <TierProgress
              description={
                pointsToRetain === 0
                  ? tAuth("memberTier.progress.retain.done", {
                      date: expiryDate,
                    })
                  : tAuth("memberTier.progress.retain.description", {
                      count: pointsToRetain,
                      date: expiryDate,
                      points: format.number(pointsToRetain),
                    })
              }
              gift={
                currentGift.renewalGift &&
                tAuth(
                  `memberTier.progress.retain.gift.${currentGift.renewalGift}`,
                  { amount },
                )
              }
              label={tAuth("memberTier.progress.retain.label", {
                tier: name,
              })}
              max={currentGift.retentionPoints}
              value={currentGift.retentionPoints - pointsToRetain}
            />
          </>
        )}
        {nextTierName && pointsToNextTier !== null && (
          <>
            <Divider flexItem />
            <TierProgress
              description={tAuth("memberTier.progress.upgrade.description", {
                count: pointsToNextTier,
                points: format.number(pointsToNextTier),
              })}
              gift={
                nextTierGift &&
                tAuth(`memberTier.progress.upgrade.gift.${nextTierGift}`, {
                  amount,
                })
              }
              label={tAuth("memberTier.progress.upgrade.label", {
                tier: nextTierName,
              })}
              max={qualifyingPoints + pointsToNextTier}
              value={qualifyingPoints}
            />
          </>
        )}
      </StyledCardContent>
    </FormCard>
  );
};

export default MemberTier;
