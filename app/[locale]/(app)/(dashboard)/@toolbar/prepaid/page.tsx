import BoardOrganizationTextField from "@/components/BoardOrganizationTextField";

import { settle } from "@/utils/fetcher";
import { getOpenOrganizations } from "@/utils/organizations";

const ToolbarPrepaidPage = async () => {
  const { data: organizations } = await settle(getOpenOrganizations());
  if (!organizations?.length) return null;

  return (
    <BoardOrganizationTextField
      board="prepaid"
      organizations={organizations}
      organizationSlug=""
    />
  );
};

export default ToolbarPrepaidPage;
