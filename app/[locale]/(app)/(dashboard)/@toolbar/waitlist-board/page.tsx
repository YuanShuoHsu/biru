import BoardOrganizationTextField from "@/components/BoardOrganizationTextField";

import { settle } from "@/utils/fetcher";
import { getOpenOrganizations } from "@/utils/organizations";

const ToolbarWaitlistBoardPage = async () => {
  const { data: organizations } = await settle(getOpenOrganizations());
  if (!organizations?.length) return null;

  return (
    <BoardOrganizationTextField
      board="waitlist-board"
      organizations={organizations}
      organizationSlug=""
    />
  );
};

export default ToolbarWaitlistBoardPage;
