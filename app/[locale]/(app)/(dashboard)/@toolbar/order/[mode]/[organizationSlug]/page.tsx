import { StoreStack } from "./styled";

import ErrorAlert from "@/components/ErrorAlert";
import OrderOrganizationTextField from "@/components/OrderOrganizationTextField";
import StoreInfoButton from "@/components/StoreInfoButton";

import { ORDER_MODE } from "@/constants/orderMode";

import { settle } from "@/utils/fetcher";
import {
  getOpenOrganizations,
  isOnlyStoreUnopened,
  withCurrentOrganization,
} from "@/utils/organizations";

interface ToolbarOrderModeOrganizationSlugPageProps {
  params: Promise<{ mode: string; organizationSlug: string }>;
}

const ToolbarOrderModeOrganizationSlugPage = async ({
  params,
}: ToolbarOrderModeOrganizationSlugPageProps) => {
  const { mode, organizationSlug } = await params;

  const { data: openOrganizations, error } = await settle(
    getOpenOrganizations(),
  );
  if (error) return <ErrorAlert />;
  const organizations = await withCurrentOrganization(
    openOrganizations,
    organizationSlug,
  );
  // 店內點餐模式不能換門市，只看目前這間
  const selectableOrganizations =
    mode === ORDER_MODE.Pickup
      ? organizations
      : organizations.filter(({ slug }) => slug === organizationSlug);
  if (await isOnlyStoreUnopened(selectableOrganizations)) return null;

  const organization =
    mode === ORDER_MODE.Pickup &&
    organizations.find(({ slug }) => slug === organizationSlug);

  return (
    <StoreStack direction="row">
      <OrderOrganizationTextField
        mode={mode}
        organizations={organizations}
        organizationSlug={organizationSlug}
      />
      {organization && <StoreInfoButton organization={organization} />}
    </StoreStack>
  );
};

export default ToolbarOrderModeOrganizationSlugPage;
