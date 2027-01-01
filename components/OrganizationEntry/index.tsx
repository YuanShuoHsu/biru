import ErrorAlert from "@/components/ErrorAlert";
import StoreOpeningNotice from "@/components/StoreOpeningNotice";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getOpenOrganizations } from "@/utils/organizations";

interface OrganizationEntryProps {
  locale: Locale;
  pathname: string;
}

const OrganizationEntry = async ({
  locale,
  pathname,
}: OrganizationEntryProps) => {
  const { data: organizations, error } = await settle(getOpenOrganizations());
  if (error) return <ErrorAlert />;
  if (!organizations.length) return <StoreOpeningNotice />;
  if (organizations.length === 1)
    redirect({ href: `${pathname}/${organizations[0].slug}`, locale });

  return null;
};

export default OrganizationEntry;
