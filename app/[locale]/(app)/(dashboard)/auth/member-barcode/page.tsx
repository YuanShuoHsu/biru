import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import MemberBarcode from ".";

import { routing } from "@/i18n/routing";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/auth/member-barcode">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("memberBarcode.label") };
};

const AuthMemberBarcodePage = () => <MemberBarcode />;

export default AuthMemberBarcodePage;
