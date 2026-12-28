// https://mui.com/material-ui/react-progress/#LinearWithAriaValueText.tsx

"use client";

import { useFormatter } from "next-intl";
import { useId } from "react";

import { LinearProgress, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const LabelStack = styled(Stack)(({ theme }) => ({
  justifyContent: "space-between",
  gap: theme.spacing(2),
}));

const ValueTypography = styled(Typography)({
  flexShrink: 0,
});

const StyledLinearProgress = styled(LinearProgress)(({ theme }) => ({
  height: theme.spacing(1),
  borderRadius: theme.shape.borderRadius,
}));

interface TierProgressProps {
  label: string;
  remaining: number;
  value: number;
}

const TierProgress = ({ label, remaining, value }: TierProgressProps) => {
  const format = useFormatter();

  const labelId = useId();

  const max = value + remaining;
  const valueText = `${format.number(value)} / ${format.number(max)}`;

  return (
    <StyledStack>
      <LabelStack direction="row">
        <Typography id={labelId} variant="body2">
          {label}
        </Typography>
        <ValueTypography color="textSecondary" variant="body2">
          {valueText}
        </ValueTypography>
      </LabelStack>
      <StyledLinearProgress
        aria-labelledby={labelId}
        aria-valuetext={valueText}
        max={max}
        value={value}
        variant="determinate"
      />
    </StyledStack>
  );
};

export default TierProgress;
