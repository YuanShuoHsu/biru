import BoardOrganizationTextField from "@/components/BoardOrganizationTextField";

import { settle } from "@/utils/fetcher";
import { getOpenOrganizations } from "@/utils/organizations";

const ToolbarOrderBoardPage = async () => {
  const { data: organizations } = await settle(getOpenOrganizations());
  if (!organizations?.length) return null;

  return (
    <BoardOrganizationTextField
      board="order-board"
      organizations={organizations}
      organizationSlug=""
    />
  );
};

export default ToolbarOrderBoardPage;
