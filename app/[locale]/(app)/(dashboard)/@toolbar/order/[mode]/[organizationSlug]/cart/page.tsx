import ErrorAlert from "@/components/ErrorAlert";
import OrderOrganizationTextField from "@/components/OrderOrganizationTextField";

import { settle } from "@/utils/fetcher";
import {
  getOrganizations,
  withCurrentOrganization,
} from "@/utils/organizations";

interface ToolbarOrderModeOrganizationSlugCartPageProps {
  params: Promise<{ mode: string; organizationSlug: string }>;
}

const ToolbarOrderModeOrganizationSlugCartPage = async ({
  params,
}: ToolbarOrderModeOrganizationSlugCartPageProps) => {
  const { mode, organizationSlug } = await params;

  const { data: organizations, error } = await settle(getOrganizations());
  if (error) return <ErrorAlert />;

  return (
    <OrderOrganizationTextField
      mode={mode}
      organizations={await withCurrentOrganization(
        organizations,
        organizationSlug,
      )}
      organizationSlug={organizationSlug}
      readOnly
    />
  );
};

export default ToolbarOrderModeOrganizationSlugCartPage;
