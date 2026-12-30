// https://mui.com/material-ui/react-stepper/#HorizontalStepperWithError.tsx

"use client";

import { useTranslations } from "next-intl";

import { Step, StepLabel, Stepper } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MyMemberTier } from "@/types/points";

const StyledStepLabel = styled(StepLabel)(({ theme }) => ({
  "& .MuiStepLabel-labelContainer": {
    textAlign: "center",
  },
  "& .MuiStepLabel-label.Mui-active": {
    color: theme.vars.palette.primary.main,
    fontWeight: "bold",
  },
}));

interface TierLadderProps {
  memberTier: MyMemberTier;
}

const TierLadder = ({
  memberTier: { gifts, starterName, tier: currentTier },
}: TierLadderProps) => {
  const tAuth = useTranslations("auth");

  const steps: Pick<MyMemberTier["gifts"][number], "name" | "tier">[] = [
    { name: starterName, tier: "starter" },
    ...gifts,
  ];
  const activeStep = steps.findIndex(({ tier }) => tier === currentTier);

  return (
    <Stepper
      activeStep={activeStep}
      alternativeLabel
      aria-label={tAuth("memberTier.ladder")}
    >
      {steps.map(({ name, tier }, index) => (
        <Step
          aria-current={index === activeStep ? "step" : undefined}
          key={tier}
        >
          <StyledStepLabel>{name}</StyledStepLabel>
        </Step>
      ))}
    </Stepper>
  );
};

export default TierLadder;
