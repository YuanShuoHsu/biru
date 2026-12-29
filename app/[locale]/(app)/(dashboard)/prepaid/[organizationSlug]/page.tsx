import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import Prepaid from ".";

import ErrorAlert from "@/components/ErrorAlert";
import StoreOpeningNotice from "@/components/StoreOpeningNotice";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getOrganization, redirectToCurrentSlug } from "@/utils/organizations";
import { getPrepaidPlans } from "@/utils/prepaidPlans";

interface PrepaidPageProps {
  params: Promise<{ locale: Locale; organizationSlug: string }>;
}

export const generateMetadata = async ({
  params,
}: PrepaidPageProps): Promise<Metadata> => {
  const { locale, organizationSlug } = await params;
  const [tPrepaid, { data: organization }] = await Promise.all([
    getTranslations({ locale, namespace: "prepaid" }),
    settle(getOrganization(organizationSlug)),
  ]);

  return {
    title: tPrepaid("title", {
      organizationName: organization?.name || organizationSlug,
    }),
  };
};

const PrepaidPage = async ({ params }: PrepaidPageProps) => {
  const { organizationSlug } = await params;

  const { data: organization, error } = await settle(
    getOrganization(organizationSlug),
  );
  if (error?.status === 404) notFound();
  if (error) return <ErrorAlert />;

  await redirectToCurrentSlug(
    organization,
    organizationSlug,
    (slug) => `/prepaid/${slug}`,
  );
  if (organization.closedAt) return notFound();
  if (organization.comingSoon)
    return <StoreOpeningNotice organization={organization} />;

  const { data: plans, error: plansError } = await settle(
    getPrepaidPlans(organization.slug),
  );
  if (plansError) return <ErrorAlert />;

  return <Prepaid organizationSlug={organization.slug} plans={plans} />;
};

export default PrepaidPage;
