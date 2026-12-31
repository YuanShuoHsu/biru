import StoreOpeningCard from "./StoreOpeningCard";

import type { OrganizationResponse } from "@/types/organizations";

import { settle } from "@/utils/fetcher";
import { getOpenOrganizations } from "@/utils/organizations";

interface StoreOpeningNoticeProps {
  organization?: OrganizationResponse;
  showReservation?: boolean;
}

const StoreOpeningNotice = async ({
  organization,
  showReservation,
}: StoreOpeningNoticeProps) => {
  const { data: organizations = [] } = await settle(getOpenOrganizations());

  return (
    <StoreOpeningCard
      organization={organization}
      orderableSlugs={organizations.flatMap(({ comingSoon, slug }) =>
        comingSoon ? [] : slug,
      )}
      showReservation={showReservation}
    />
  );
};

export default StoreOpeningNotice;
