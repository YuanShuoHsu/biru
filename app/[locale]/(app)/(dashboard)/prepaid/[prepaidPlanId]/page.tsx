import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import PrepaidPurchase from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { query } from "@/constants/query";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { getCheckoutDefaults } from "@/utils/checkoutDefaults";
import { settle } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getPrepaidPausedUntil, getPrepaidPlans } from "@/utils/prepaidPlans";
import { getSession } from "@/utils/session";

interface PrepaidPurchasePageProps {
  params: Promise<{
    locale: Locale;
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
  const [{ locale, prepaidPlanId }, { sets }] = await Promise.all([
    params,
    searchParams,
  ]);

  const setQuantity = Math.max(1, Math.trunc(Number(sets)) || 1);

  if (!(await getSession()))
    redirect({
      href: getHref("/auth/sign-in", {
        [query.redirectTo]: getHref(`/prepaid/${prepaidPlanId}`, {
          [query.sets]: setQuantity > 1 ? setQuantity : null,
        }),
      }),
      locale,
    });

  const { data: plans, error } = await settle(getPrepaidPlans());
  if (error) return <ErrorAlert />;

  const plan = plans.data.find(({ id }) => id === prepaidPlanId);
  if (!plan || !plans.sellerSlug) return notFound();

  const [checkoutDefaults, pausedUntil] = await Promise.all([
    getCheckoutDefaults(),
    getPrepaidPausedUntil(),
  ]);

  return (
    <PrepaidPurchase
      initialSetQuantity={Math.min(setQuantity, plan.maxSetQuantity)}
      lastInvoice={checkoutDefaults?.invoice}
      pausedUntil={pausedUntil}
      plan={plan}
      sellerSlug={plans.sellerSlug}
    />
  );
};

export default PrepaidPurchasePage;
