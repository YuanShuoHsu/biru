import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import OrganizationEntry from "@/components/OrganizationEntry";

import type { Locale } from "@/i18n/routing";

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

const PrepaidPage = async ({ params }: PrepaidPageProps) => {
  const { locale } = await params;

  return <OrganizationEntry locale={locale} pathname="/prepaid" />;
};

export default PrepaidPage;
