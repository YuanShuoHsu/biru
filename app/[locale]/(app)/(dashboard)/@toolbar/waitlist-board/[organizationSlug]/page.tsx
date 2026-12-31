import ErrorAlert from "@/components/ErrorAlert";
import BoardOrganizationTextField from "@/components/BoardOrganizationTextField";

import { settle } from "@/utils/fetcher";
import {
  getOpenOrganizations,
  isOnlyStoreUnopened,
} from "@/utils/organizations";

interface ToolbarWaitlistBoardOrganizationSlugPageProps {
  params: Promise<{ organizationSlug: string }>;
}

const ToolbarWaitlistBoardOrganizationSlugPage = async ({
  params,
}: ToolbarWaitlistBoardOrganizationSlugPageProps) => {
  const { organizationSlug } = await params;

  const { data: organizations, error } = await settle(getOpenOrganizations());
  if (error) return <ErrorAlert />;
  if (await isOnlyStoreUnopened(organizations)) return null;

  return (
    <BoardOrganizationTextField
      board="waitlist-board"
      organizations={organizations}
      organizationSlug={organizationSlug}
    />
  );
};

export default ToolbarWaitlistBoardOrganizationSlugPage;
