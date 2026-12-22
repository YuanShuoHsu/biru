import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import Tablet from ".";

import { routing } from "@/i18n/routing";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/tablet">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tTablet = await getTranslations({ locale, namespace: "tablet" });

  return {
    robots: { follow: false, index: false },
    title: tTablet("title"),
  };
};

const TabletPage = () => <Tablet />;

export default TabletPage;
