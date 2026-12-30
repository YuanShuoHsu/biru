"use client";

import OrderStepper from "@/components/OrderStepper";

import { useOrderPath } from "@/hooks/useOrderPath";

import { usePathname } from "@/i18n/navigation";

import { Container } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledContainer = styled(Container)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
}));

interface StepperLayoutProps {
  children: React.ReactNode;
}

const StepperLayout = ({ children }: StepperLayoutProps) => {
  const pathname = usePathname();
  const isComplete = pathname === `${useOrderPath()}/complete`;

  return (
    <StyledContainer disableGutters maxWidth="sm">
      {!isComplete && <OrderStepper />}
      {children}
    </StyledContainer>
  );
};

export default StepperLayout;
