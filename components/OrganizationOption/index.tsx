import OrganizationStatusChip from "@/components/OrganizationStatusChip";

import { useStoreAddress } from "@/hooks/useStoreAddress";

import { ListItemText, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";

const StyledStack = styled(Stack)(({ theme }) => ({
  minWidth: 0,
  flex: 1,
  alignItems: "center",
  gap: theme.spacing(2),
  whiteSpace: "normal",
  overflowWrap: "anywhere",
}));

interface OrganizationOptionProps {
  organization: OrganizationResponse;
}

const OrganizationOption = ({ organization }: OrganizationOptionProps) => {
  const getStoreAddress = useStoreAddress();

  return (
    <StyledStack direction="row">
      <ListItemText
        primary={organization.name}
        secondary={getStoreAddress(organization)}
      />
      <OrganizationStatusChip organization={organization} />
    </StyledStack>
  );
};

export default OrganizationOption;
