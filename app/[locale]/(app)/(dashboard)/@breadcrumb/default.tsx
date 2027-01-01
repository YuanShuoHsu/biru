import { Suspense } from "react";

import RouterBreadcrumbs from "@/components/RouterBreadcrumbs";

import { settle } from "@/utils/fetcher";
import { getOpenOrganizations } from "@/utils/organizations";

const OrganizationBreadcrumbs = async () => {
  const { data: organizations } = await settle(getOpenOrganizations());

  return (
    <RouterBreadcrumbs
      onlyOrganizationSlug={
        organizations?.length === 1 ? organizations[0].slug : undefined
      }
    />
  );
};

const BreadcrumbDefault = () => (
  <Suspense fallback={<RouterBreadcrumbs />}>
    <OrganizationBreadcrumbs />
  </Suspense>
);

export default BreadcrumbDefault;
