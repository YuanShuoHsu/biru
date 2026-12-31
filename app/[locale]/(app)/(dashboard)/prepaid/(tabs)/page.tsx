import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import Prepaid from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getPrepaidPlans } from "@/utils/prepaidPlans";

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
  const { data: plans, error } = await settle(getPrepaidPlans());
  if (error) return <ErrorAlert />;

  return <Prepaid plans={plans.data} />;
};

export default PrepaidPage;
