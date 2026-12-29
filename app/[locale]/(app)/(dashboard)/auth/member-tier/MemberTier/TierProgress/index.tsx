// https://mui.com/material-ui/react-progress/#LinearWithAriaValueText.tsx

"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";

import { LinearProgress, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyMemberTier } from "@/types/points";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const LabelTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledLinearProgress = styled(LinearProgress)(({ theme }) => ({
  height: theme.spacing(1),
  borderRadius: theme.shape.borderRadius,
}));

interface TierProgressProps {
  memberTier: MyMemberTier;
}

const TierProgress = ({
  memberTier: { nextTierName, pointsToNextTier, qualifyingPoints },
}: TierProgressProps) => {
  const format = useFormatter();

  const labelId = useId();

  const tAuth = useTranslations("auth");

  const max = qualifyingPoints + (pointsToNextTier ?? 0);
  const valueText = [qualifyingPoints, ...(pointsToNextTier ? [max] : [])]
    .map((points) => format.number(points))
    .join(" / ");

  return (
    <StyledStack>
      <LabelTypography id={labelId} variant="body2">
        {pointsToNextTier && nextTierName
          ? tAuth("memberTier.toNextTier", {
              count: pointsToNextTier,
              points: format.number(pointsToNextTier),
              tier: nextTierName,
            })
          : tAuth("memberTier.highest")}
      </LabelTypography>
      {!!pointsToNextTier && (
        <StyledLinearProgress
          aria-labelledby={labelId}
          aria-valuetext={valueText}
          max={max}
          value={qualifyingPoints}
          variant="determinate"
        />
      )}
      <Typography color="textSecondary" variant="caption">
        {tAuth("memberTier.qualifyingPoints", { points: valueText })}
      </Typography>
    </StyledStack>
  );
};

export default TierProgress;
