"use client";

import { useParams } from "next/navigation";

import BottomBarSkeleton from "@/components/BottomBarSkeleton";
import CardSkeletons from "@/components/CardSkeletons";
import OrderStepper from "@/components/OrderStepper";

import { Container } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledContainer = styled(Container)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
}));

const PrepaidPurchaseLoading = () => {
  const { prepaidPlanId } = useParams<{ prepaidPlanId: string }>();

  return (
    <StyledContainer disableGutters maxWidth="sm">
      <OrderStepper isPaymentDue prepaidPlanId={prepaidPlanId} />
      <CardSkeletons
        heights={[
          { xs: 655, sm: 637 },
          { xs: 665, sm: 593 },
        ]}
      />
      <BottomBarSkeleton />
    </StyledContainer>
  );
};

export default PrepaidPurchaseLoading;
