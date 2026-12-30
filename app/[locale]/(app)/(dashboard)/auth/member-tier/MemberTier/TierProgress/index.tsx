// https://mui.com/material-ui/react-progress/#LinearWithAriaValueText.tsx

"use client";

import { useFormatter } from "next-intl";
import { useId } from "react";

import { CardGiftcard } from "@mui/icons-material";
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

const LabelStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  justifyContent: "space-between",
  gap: theme.spacing(1),
}));

const GiftStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface TierProgressProps {
  description: string;
  gift: string | null;
  label: string;
  max: number;
  value: number;
}

const TierProgress = ({
  description,
  gift,
  label,
  max,
  value,
}: TierProgressProps) => {
  const format = useFormatter();

  const id = useId();

  const valueText = [value, max]
    .map((points) => format.number(points))
    .join(" / ");

  return (
    <StyledStack>
      <LabelStack>
        <LabelTypography id={`${id}-label`} variant="body1">
          {label}
        </LabelTypography>
        <LabelTypography color="primary" noWrap variant="body1">
          {valueText}
        </LabelTypography>
      </LabelStack>
      <StyledLinearProgress
        aria-describedby={`${id}-description`}
        aria-labelledby={`${id}-label`}
        aria-valuetext={valueText}
        max={max}
        value={value}
        variant="determinate"
      />
      <Typography id={`${id}-description`} variant="body2">
        {description}
      </Typography>
      {gift && (
        <GiftStack>
          <CardGiftcard color="primary" fontSize="small" />
          <Typography variant="body2">{gift}</Typography>
        </GiftStack>
      )}
    </StyledStack>
  );
};

export default TierProgress;
