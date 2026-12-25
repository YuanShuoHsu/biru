import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import Referral from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { routing } from "@/i18n/routing";

import type { MyReferralResponse, PublicReferral } from "@/types/referrals";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { toLocalPath } from "@/utils/href";
import { getSession } from "@/utils/session";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/auth/referral">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("referral.label") };
};

const AuthReferralPage = async ({
  searchParams,
}: PageProps<"/[locale]/auth/referral">) => {
  const [locale, reqHeaders, ipHeaders, session, { redirectTo, ref }] =
    await Promise.all([
      getLocale(),
      headers(),
      clientIpHeaders(),
      getSession(),
      searchParams,
    ]);
  const code = typeof ref === "string" ? ref.trim() : "";

  const [
    { data: invitation, error: invitationError },
    { data: mine, error: mineError },
  ] = await Promise.all([
    code
      ? settle(
          fetcher<PublicReferral>(
            `/api/referrals/${encodeURIComponent(code)}?lang=${locale}`,
            { headers: ipHeaders },
          ),
        )
      : { data: undefined, error: undefined },
    session
      ? settle(
          fetcher<MyReferralResponse>(`/api/users/me/referral?lang=${locale}`, {
            headers: {
              cookie: reqHeaders.get("cookie") || "",
              ...ipHeaders,
            },
          }),
        )
      : { data: undefined, error: undefined },
  ]);
  if (mineError || (invitationError && invitationError.status !== 404))
    return <ErrorAlert />;

  return (
    <Referral
      code={code}
      invitation={invitation}
      mine={mine?.referral}
      redirectTo={toLocalPath(redirectTo)}
    />
  );
};

export default AuthReferralPage;
