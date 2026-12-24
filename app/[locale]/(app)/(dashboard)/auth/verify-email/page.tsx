import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import AuthVerifyEmail from ".";

import type { Locale } from "@/i18n/routing";

import { toLocalPath } from "@/utils/href";

// biru-api 寄出的更換信箱連結，token 帶 better-auth 的 requestType；只用來選畫面，有效與否由 API 判斷
const isEmailChangeToken = (token: string) => {
  try {
    const { requestType } = JSON.parse(
      Buffer.from(token.split(".")[1] ?? "", "base64url").toString(),
    ) as { requestType?: string };

    return !!requestType?.startsWith("change-email-");
  } catch {
    return false;
  }
};

interface AuthVerifyEmailPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    email?: string;
    redirectTo?: string;
    token?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: AuthVerifyEmailPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("verifyEmail.label") };
};

const AuthVerifyEmailPage = async ({
  params,
  searchParams,
}: AuthVerifyEmailPageProps) => {
  const [{ locale }, { email, redirectTo, token }] = await Promise.all([
    params,
    searchParams,
  ]);

  const safeEmail = typeof email === "string" ? email : "";
  const safeRedirectTo = toLocalPath(redirectTo);
  const safeToken = typeof token === "string" ? token : "";

  if (!safeEmail && !safeToken) notFound();

  return (
    <AuthVerifyEmail
      email={safeEmail}
      isEmailChange={isEmailChangeToken(safeToken)}
      locale={locale}
      redirectTo={safeRedirectTo}
      token={safeToken}
    />
  );
};

export default AuthVerifyEmailPage;
