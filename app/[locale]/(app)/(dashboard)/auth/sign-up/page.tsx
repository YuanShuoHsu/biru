import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import AuthSignUp from ".";

import type { Locale } from "@/i18n/routing";

import { toLocalPath } from "@/utils/href";

interface AuthSignUpPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ redirectTo?: string }>;
}

export const generateMetadata = async ({
  params,
}: AuthSignUpPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("signUp.label") };
};

const AuthSignUpPage = async ({
  params,
  searchParams,
}: AuthSignUpPageProps) => {
  const [{ locale }, { redirectTo }] = await Promise.all([
    params,
    searchParams,
  ]);

  const safeRedirectTo = toLocalPath(redirectTo);

  return <AuthSignUp locale={locale} redirectTo={safeRedirectTo} />;
};

export default AuthSignUpPage;
