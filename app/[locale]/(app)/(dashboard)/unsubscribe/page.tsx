import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import Unsubscribe from ".";

import type { Locale } from "@/i18n/routing";

interface UnsubscribePageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ token?: string | string[] }>;
}

export const generateMetadata = async ({
  params,
}: UnsubscribePageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tUnsubscribe = await getTranslations({
    locale,
    namespace: "unsubscribe",
  });

  return { robots: { index: false }, title: tUnsubscribe("label") };
};

const UnsubscribePage = async ({ searchParams }: UnsubscribePageProps) => {
  const { token } = await searchParams;

  if (typeof token !== "string" || !token) notFound();

  return <Unsubscribe token={token} />;
};

export default UnsubscribePage;
