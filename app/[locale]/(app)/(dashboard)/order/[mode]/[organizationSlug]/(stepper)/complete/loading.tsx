"use client";

import OrderStepper from "@/components/OrderStepper";

import { Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const ReceiptSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(29),
}));

const ButtonSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(5.5),
}));

const OrderModeOrganizationSlugCompleteLoading = () => (
  <>
    <OrderStepper />
    <ReceiptSkeleton aria-busy variant="rounded" />
    <ButtonSkeleton variant="rounded" />
  </>
);

export default OrderModeOrganizationSlugCompleteLoading;
