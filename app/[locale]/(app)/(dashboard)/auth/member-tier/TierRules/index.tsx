"use client";

import { useTranslations } from "next-intl";

import GuideSection from "../GuideSection";

import TierTable from "./TierTable";

import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { Divider, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyMemberTier } from "@/types/points";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

interface TierRulesProps {
  memberTier: MyMemberTier;
}

const TierRules = ({ memberTier }: TierRulesProps) => {
  const tAuth = useTranslations("auth");

  return (
    <FormCard>
      <StyledCardHeader
        title={
          <StyledTypography color="primary" variant="h6">
            {tAuth("memberTier.rules.label")}
          </StyledTypography>
        }
      />
      <StyledCardContent>
        <TierTable memberTier={memberTier} />
        <GuideSection
          description={tAuth("memberTier.rules.upgrade.description")}
          label={tAuth("memberTier.rules.upgrade.label")}
        />
        <Divider flexItem />
        <GuideSection
          description={tAuth("memberTier.rules.retain.description")}
          label={tAuth("memberTier.rules.retain.label")}
        />
      </StyledCardContent>
    </FormCard>
  );
};

export default TierRules;
