"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import OrganizationOption from "@/components/OrganizationOption";
import OrganizationStatusChip from "@/components/OrganizationStatusChip";

import { ORDER_MODE } from "@/constants/orderMode";

import { useRouter } from "@/i18n/navigation";

import type { OrganizationResponse } from "@/types/organizations";

import { MenuItem, Stack, TextField, Typography, styled } from "@mui/material";

export const StyledTextField = styled(TextField)(({ theme }) => ({
  [theme.breakpoints.up("sm")]: {
    width: theme.spacing(30),
  },
}));

const ValueStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),

  "& .MuiChip-root": {
    flexShrink: 0,
    marginBlock: theme.spacing(-0.5),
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
        input: isDineIn ? { readOnly: true } : undefined,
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

                if (!selectedOrganization)
                  return (
                    <em>{tOrder("organizationSlug.select.placeholder")}</em>
                  );
                if (readOnly) return selectedOrganization.name;

                return (
                  <ValueStack direction="row">
                    <Typography component="span" noWrap variant="inherit">
                      {selectedOrganization.name}
                    </Typography>
                    <Suspense>
                      <OrganizationStatusChip
                        organization={selectedOrganization}
                      />
                    </Suspense>
                  </ValueStack>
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
