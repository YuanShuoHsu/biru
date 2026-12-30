// https://mui.com/material-ui/react-progress/#LinearWithAriaValueText.tsx

"use client";

import { useFormatter } from "next-intl";
import { useId } from "react";

import { LinearProgress, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const LabelTypography = styled(Typography)({
  fontWeight: "bold",
});

const StyledLinearProgress = styled(LinearProgress)(({ theme }) => ({
  height: theme.spacing(1.5),
  borderRadius: theme.spacing(1),

  "& .MuiLinearProgress-bar": {
    borderRadius: theme.spacing(1),
    animation: `tierProgress 1s ${theme.transitions.easing.easeOut}`,

    "@media (prefers-reduced-motion: reduce)": {
      animation: "none",
    },
  },

  "@keyframes tierProgress": {
    from: {
      transform: "translateX(-100%)",
    },
  },
}));

const PeriodStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  justifyContent: "space-between",
  gap: theme.spacing(1),
}));

interface TierProgressProps {
  label: string;
  max: number;
  period: string | null;
  value: number;
}

const TierProgress = ({ label, max, period, value }: TierProgressProps) => {
  const format = useFormatter();

  const labelId = useId();

  const valueText = [value, max]
    .map((points) => format.number(points))
    .join(" / ");

  return (
    <StyledStack>
      <LabelTypography id={labelId} variant="body1">
        {label}
      </LabelTypography>
      <StyledLinearProgress
        aria-labelledby={labelId}
        aria-valuetext={period ? valueText : label}
        max={max}
        value={value}
        variant="determinate"
      />
      {period && (
        <PeriodStack>
          <Typography color="textSecondary" variant="body2">
            {period}
          </Typography>
          <Typography color="textSecondary" variant="body2">
            {valueText}
          </Typography>
        </PeriodStack>
      )}
    </StyledStack>
  );
};

export default TierProgress;
