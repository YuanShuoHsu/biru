import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import TabletApproval from ".";

import { routing } from "@/i18n/routing";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/auth/tablet-approval">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("tabletApproval.label") };
};

const AuthTabletApprovalPage = async ({
  searchParams,
}: PageProps<"/[locale]/auth/tablet-approval">) => {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) notFound();

  return <TabletApproval token={token} />;
};

export default AuthTabletApprovalPage;
