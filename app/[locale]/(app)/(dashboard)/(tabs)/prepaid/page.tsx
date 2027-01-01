import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import Prepaid from ".";

import ErrorAlert from "@/components/ErrorAlert";
import StoreOpeningNotice from "@/components/StoreOpeningNotice";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getOpenOrganizations } from "@/utils/organizations";
import { getPrepaidPausedUntil, getPrepaidPlans } from "@/utils/prepaidPlans";

interface PrepaidPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: PrepaidPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPrepaid = await getTranslations({ locale, namespace: "prepaid" });

  return { title: tPrepaid("label") };
};

const PrepaidPage = async () => {
  const [{ data: organizations }, { data: plans, error }, pausedUntil] =
    await Promise.all([
      settle(getOpenOrganizations()),
      settle(getPrepaidPlans()),
      getPrepaidPausedUntil(),
    ]);
  if (organizations?.every(({ comingSoon }) => comingSoon))
    return (
      <StoreOpeningNotice
        organization={organizations.length === 1 ? organizations[0] : undefined}
      />
    );
  if (error) return <ErrorAlert />;

  return <Prepaid pausedUntil={pausedUntil} plans={plans.data} />;
};

export default PrepaidPage;
