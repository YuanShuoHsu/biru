import ErrorAlert from "@/components/ErrorAlert";
import BoardOrganizationTextField from "@/components/BoardOrganizationTextField";

import { settle } from "@/utils/fetcher";
import {
  getOpenOrganizations,
  isOnlyStoreUnopened,
} from "@/utils/organizations";

interface ToolbarPrepaidOrganizationSlugPageProps {
  params: Promise<{ organizationSlug: string }>;
}

const ToolbarPrepaidOrganizationSlugPage = async ({
  params,
}: ToolbarPrepaidOrganizationSlugPageProps) => {
  const { organizationSlug } = await params;

  const { data: organizations, error } = await settle(getOpenOrganizations());
  if (error) return <ErrorAlert />;
  if (await isOnlyStoreUnopened(organizations)) return null;

  return (
    <BoardOrganizationTextField
      board="prepaid"
      organizations={organizations}
      organizationSlug={organizationSlug}
    />
  );
};

export default ToolbarPrepaidOrganizationSlugPage;
