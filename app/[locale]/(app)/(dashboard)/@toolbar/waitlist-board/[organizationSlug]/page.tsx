import ErrorAlert from "@/components/ErrorAlert";
import BoardOrganizationTextField from "@/components/BoardOrganizationTextField";

import { settle } from "@/utils/fetcher";
import {
  getOpenOrganizations,
  isOnlyStoreUnopened,
  withCurrentOrganization,
} from "@/utils/organizations";

interface ToolbarWaitlistBoardOrganizationSlugPageProps {
  params: Promise<{ organizationSlug: string }>;
}

const ToolbarWaitlistBoardOrganizationSlugPage = async ({
  params,
}: ToolbarWaitlistBoardOrganizationSlugPageProps) => {
  const { organizationSlug } = await params;

  const { data: openOrganizations, error } = await settle(
    getOpenOrganizations(),
  );
  if (error) return <ErrorAlert />;
  const organizations = await withCurrentOrganization(
    openOrganizations,
    organizationSlug,
  );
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
