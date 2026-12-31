import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import PrepaidPurchase from ".";

import ErrorAlert from "@/components/ErrorAlert";
import StoreOpeningNotice from "@/components/StoreOpeningNotice";

import { query } from "@/constants/query";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { getCheckoutDefaults } from "@/utils/checkoutDefaults";
import { settle } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getOrganization, redirectToCurrentSlug } from "@/utils/organizations";
import { getPrepaidPlans } from "@/utils/prepaidPlans";
import { getSession } from "@/utils/session";

interface PrepaidPurchasePageProps {
  params: Promise<{
    locale: Locale;
    organizationSlug: string;
    prepaidPlanId: string;
  }>;
  searchParams: Promise<{ sets?: string | string[] }>;
}

export const generateMetadata = async ({
  params,
}: PrepaidPurchasePageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPrepaid = await getTranslations({ locale, namespace: "prepaid" });

  return { robots: { index: false }, title: tPrepaid("purchase.label") };
};

const PrepaidPurchasePage = async ({
  params,
  searchParams,
}: PrepaidPurchasePageProps) => {
  const [{ locale, organizationSlug, prepaidPlanId }, { sets }] =
    await Promise.all([params, searchParams]);

  const setQuantity = Math.max(1, Math.trunc(Number(sets)) || 1);
  const hrefOf = (slug: string) =>
    getHref(`/prepaid/${slug}/${prepaidPlanId}`, {
      [query.sets]: setQuantity > 1 ? setQuantity : null,
    });

  const { data: organization, error } = await settle(
    getOrganization(organizationSlug),
  );
  if (error?.status === 404) notFound();
  if (error) return <ErrorAlert />;

  await redirectToCurrentSlug(organization, organizationSlug, hrefOf);
  if (organization.closedAt) return notFound();
  if (organization.comingSoon)
    return <StoreOpeningNotice organization={organization} />;

  if (!(await getSession()))
    redirect({
      href: getHref("/auth/sign-in", {
        [query.redirectTo]: hrefOf(organization.slug),
      }),
      locale,
    });

  const { data: plans, error: plansError } = await settle(
    getPrepaidPlans(organization.slug),
  );
  if (plansError) return <ErrorAlert />;

  const plan = plans.find(({ id }) => id === prepaidPlanId);
  if (!plan) return notFound();

  const checkoutDefaults = await getCheckoutDefaults();

  return (
    <PrepaidPurchase
      initialSetQuantity={Math.min(setQuantity, plan.maxSetQuantity)}
      lastInvoice={checkoutDefaults?.invoice}
      organizationSlug={organization.slug}
      plan={plan}
    />
  );
};

export default PrepaidPurchasePage;
