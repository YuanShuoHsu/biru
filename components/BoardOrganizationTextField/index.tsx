"use client";

import { useTranslations } from "next-intl";

import OrganizationOption from "@/components/OrganizationOption";
import OrganizationValue from "@/components/OrganizationValue";

import { useRouter } from "@/i18n/navigation";

import type { OrganizationResponse } from "@/types/organizations";

import { MenuItem, TextField, styled } from "@mui/material";

export const StyledTextField = styled(TextField)(({ theme }) => ({
  [theme.breakpoints.up("sm")]: {
    width: theme.spacing(30),
  },
}));

interface BoardOrganizationTextFieldProps {
  board: "order-board" | "prepaid" | "waitlist-board";
  organizations: OrganizationResponse[];
  organizationSlug: string;
}

const BoardOrganizationTextField = ({
  board,
  organizations,
  organizationSlug,
}: BoardOrganizationTextFieldProps) => {
  const router = useRouter();

  const tOrder = useTranslations("order");

  const currentOrganization = organizations.find(
    ({ slug }) => slug === organizationSlug,
  );

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) =>
    router.push(`/${board}/${event.target.value}`);

  return (
    <StyledTextField
      fullWidth
      label={tOrder("organizationSlug.select.label")}
      name="organizationSlug"
      onChange={handleChange}
      required
      select
      size="small"
      slotProps={{
        inputLabel: { shrink: true },
        select: {
          displayEmpty: true,
          renderValue: () =>
            currentOrganization ? (
              <OrganizationValue organization={currentOrganization} />
            ) : (
              <em>{tOrder("organizationSlug.select.placeholder")}</em>
            ),
        },
      }}
      value={currentOrganization?.slug || ""}
    >
      <MenuItem disabled value="">
        <em>{tOrder("organizationSlug.select.placeholder")}</em>
      </MenuItem>
      {organizations.map((organization) => (
        <MenuItem key={organization.id} value={organization.slug}>
          <OrganizationOption organization={organization} />
        </MenuItem>
      ))}
    </StyledTextField>
  );
};

export default BoardOrganizationTextField;
