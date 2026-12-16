"use client";

import { Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";

const SummarySkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(35),
}));

const FormSkeleton = styled(Skeleton)(({ theme }) => ({
  height: theme.spacing(75),
}));

const OrderModeOrganizationSlugCheckoutLoading = () => (
  <>
    <SummarySkeleton aria-busy variant="rounded" />
    <FormSkeleton variant="rounded" />
  </>
);

export default OrderModeOrganizationSlugCheckoutLoading;
