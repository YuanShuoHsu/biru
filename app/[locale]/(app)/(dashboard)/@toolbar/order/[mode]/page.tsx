import OrderOrganizationTextField from "@/components/OrderOrganizationTextField";

import { settle } from "@/utils/fetcher";
import { getOpenOrganizations } from "@/utils/organizations";

interface ToolbarOrderModePageProps {
  params: Promise<{ mode: string }>;
}

const ToolbarOrderModePage = async ({ params }: ToolbarOrderModePageProps) => {
  const { mode } = await params;

  const { data: organizations } = await settle(getOpenOrganizations());
  if (!organizations?.length) return null;

  return (
    <OrderOrganizationTextField
      mode={mode}
      organizations={organizations}
      organizationSlug=""
    />
  );
};

export default ToolbarOrderModePage;
