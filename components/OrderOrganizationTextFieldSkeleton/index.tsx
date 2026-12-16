"use client";

import { useTranslations } from "next-intl";

import { StyledTextField } from "@/components/OrderOrganizationTextField";

const OrderOrganizationTextFieldSkeleton = () => {
  const tOrder = useTranslations("order");

  return (
    <StyledTextField
      aria-busy
      disabled
      fullWidth
      label={tOrder("organizationSlug.label")}
      size="small"
      slotProps={{ inputLabel: { shrink: true } }}
      value=""
    />
  );
};

export default OrderOrganizationTextFieldSkeleton;
