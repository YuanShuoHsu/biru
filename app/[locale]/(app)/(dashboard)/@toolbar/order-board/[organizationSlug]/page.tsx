import ErrorAlert from "@/components/ErrorAlert";
import BoardOrganizationTextField from "@/components/BoardOrganizationTextField";

import { settle } from "@/utils/fetcher";
import {
  getOpenOrganizations,
  isOnlyStoreUnopened,
  withCurrentOrganization,
} from "@/utils/organizations";

interface ToolbarOrderBoardOrganizationSlugPageProps {
  params: Promise<{ organizationSlug: string }>;
}

const ToolbarOrderBoardOrganizationSlugPage = async ({
  params,
}: ToolbarOrderBoardOrganizationSlugPageProps) => {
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
      board="order-board"
      organizations={organizations}
      organizationSlug={organizationSlug}
    />
  );
};

export default ToolbarOrderBoardOrganizationSlugPage;
