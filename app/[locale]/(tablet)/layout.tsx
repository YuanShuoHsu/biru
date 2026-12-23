import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import TabletShell from "./TabletShell";

import { TABLET_MANIFEST_PATH } from "@/constants/tablet";

import { routing } from "@/i18n/routing";

export const generateMetadata = async ({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tTablet = await getTranslations({ locale, namespace: "tablet" });

  return {
    manifest: TABLET_MANIFEST_PATH,
    robots: { follow: false, index: false },
    title: tTablet("title"),
  };
};

const TabletLayout = ({ children }: LayoutProps<"/[locale]">) => (
  <TabletShell>{children}</TabletShell>
);

export default TabletLayout;
