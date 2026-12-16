"use client";

import { useTranslations } from "next-intl";

import { StyledTextField } from "@/components/BoardOrganizationTextField";

const BoardOrganizationTextFieldSkeleton = () => {
  const tOrder = useTranslations("order");

  return (
    <StyledTextField
      aria-busy
      disabled
      fullWidth
      label={tOrder("organizationSlug.select.label")}
      size="small"
      slotProps={{ inputLabel: { shrink: true } }}
      value=""
    />
  );
};

export default BoardOrganizationTextFieldSkeleton;
