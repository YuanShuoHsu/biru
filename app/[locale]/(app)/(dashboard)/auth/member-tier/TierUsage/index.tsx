"use client";

import { useTranslations } from "next-intl";
import { Fragment } from "react";

import GuideSection from "../GuideSection";

import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Divider, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyMemberTier } from "@/types/points";

const TOPICS = ["earning", "balance", "gift", "changes"] as const;

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

interface TierUsageProps {
  memberTier: MyMemberTier;
}

const TierUsage = ({
  memberTier: { amountPerPoint, currency, giftValidDays },
}: TierUsageProps) => {
  const formatMoney = useFormatMoney();

  const tAuth = useTranslations("auth");

  return (
    <FormCard>
      <StyledCardHeader
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("memberTier.usage.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        {TOPICS.map((topic, index) => (
          <Fragment key={topic}>
            {index > 0 && <Divider flexItem />}
            <GuideSection
              description={tAuth(`memberTier.usage.${topic}.description`, {
                amount: formatMoney(amountPerPoint, currency),
                days: giftValidDays,
              })}
              label={tAuth(`memberTier.usage.${topic}.label`)}
            />
          </Fragment>
        ))}
      </StyledCardContent>
    </FormCard>
  );
};

export default TierUsage;
