"use client";

import { Suspense } from "react";

import OrganizationStatusChip from "@/components/OrganizationStatusChip";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),

  "& .MuiChip-root": {
    flexShrink: 0,
    marginBlock: theme.spacing(-0.5),
  },
}));

interface OrganizationValueProps {
  organization: OrganizationResponse;
}

const OrganizationValue = ({ organization }: OrganizationValueProps) => (
  <StyledStack direction="row">
    <Typography component="span" noWrap variant="inherit">
      {organization.name}
    </Typography>
    <Suspense>
      <OrganizationStatusChip organization={organization} />
    </Suspense>
  </StyledStack>
);

export default OrganizationValue;
