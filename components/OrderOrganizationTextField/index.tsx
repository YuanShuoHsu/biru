"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import OrganizationOption from "@/components/OrganizationOption";
import OrganizationStatusChip from "@/components/OrganizationStatusChip";
import OrganizationValue from "@/components/OrganizationValue";

import { ORDER_MODE } from "@/constants/orderMode";

import { useRouter } from "@/i18n/navigation";

import type { OrganizationResponse } from "@/types/organizations";

import { MenuItem, TextField, styled } from "@mui/material";

export const StyledTextField = styled(TextField)(({ theme }) => ({
  "& .MuiInputBase-readOnly .MuiSelect-select.MuiSelect-select": {
    paddingRight: theme.spacing(1.75),
  },

  [theme.breakpoints.up("sm")]: {
    width: theme.spacing(30),
  },
}));

const HiddenSelectIcon = () => null;

interface OrderOrganizationTextFieldProps {
  mode: string;
  organizations: OrganizationResponse[];
  organizationSlug: string;
  readOnly?: boolean;
}

const OrderOrganizationTextField = ({
  mode,
  organizations,
  organizationSlug,
  readOnly = false,
}: OrderOrganizationTextFieldProps) => {
  const router = useRouter();

  const tOrder = useTranslations("order");

  const isDineIn = mode !== ORDER_MODE.Pickup;

  const currentOrganization = organizations.find(
    ({ slug }) => slug === organizationSlug,
  );

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) =>
    router.push(`/order/${mode}/${event.target.value}`);

  return (
    <StyledTextField
      fullWidth
      label={tOrder(
        isDineIn ? "organizationSlug.label" : "organizationSlug.select.label",
      )}
      name={isDineIn ? undefined : "organizationSlug"}
      onChange={isDineIn ? undefined : handleChange}
      required={!isDineIn}
      select={!isDineIn}
      size="small"
      slotProps={{
        input: isDineIn
          ? {
              endAdornment: currentOrganization && (
                <Suspense>
                  <OrganizationStatusChip organization={currentOrganization} />
                </Suspense>
              ),
              readOnly: true,
            }
          : undefined,
        inputLabel: { shrink: true },
        select: isDineIn
          ? undefined
          : {
              displayEmpty: true,
              IconComponent: readOnly ? HiddenSelectIcon : undefined,
              readOnly,
              renderValue: (selected) => {
                const selectedOrganization = organizations.find(
                  ({ slug }) => slug === selected,
                );

                return selectedOrganization ? (
                  <OrganizationValue organization={selectedOrganization} />
                ) : (
                  <em>{tOrder("organizationSlug.select.placeholder")}</em>
                );
              },
            },
      }}
      value={
        isDineIn
          ? currentOrganization?.name || ""
          : currentOrganization?.slug || ""
      }
    >
      {isDineIn
        ? null
        : [
            <MenuItem disabled key="" value="">
              <em>{tOrder("organizationSlug.select.placeholder")}</em>
            </MenuItem>,
            ...organizations.map((organization) => (
              <MenuItem key={organization.id} value={organization.slug}>
                <OrganizationOption organization={organization} />
              </MenuItem>
            )),
          ]}
    </StyledTextField>
  );
};

export default OrderOrganizationTextField;
