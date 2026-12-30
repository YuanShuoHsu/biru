import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import CustomerSerials from "./CustomerSerials";
import MemberTier from "./MemberTier";
import TierRules from "./TierRules";
import TierUsage from "./TierUsage";

import ErrorAlert from "@/components/ErrorAlert";

import { routing } from "@/i18n/routing";

import type { MyCustomerSerial } from "@/types/leaderboards";
import type { MyMemberTier } from "@/types/points";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/auth/member-tier">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("memberTier.label") };
};

const AuthMemberTierPage = async () => {
  const [locale, reqHeaders] = await Promise.all([getLocale(), headers()]);
  const requestHeaders = {
    cookie: reqHeaders.get("cookie") || "",
    ...(await clientIpHeaders()),
  };
  const [
    { data: memberTier, error: memberTierError },
    { data: serials, error: serialsError },
  ] = await Promise.all([
    settle(
      fetcher<MyMemberTier>(`/api/users/me/member-tier?lang=${locale}`, {
        headers: requestHeaders,
      }),
    ),
    settle(
      fetcher<MyCustomerSerial[]>("/api/users/me/customer-serials", {
        headers: requestHeaders,
      }),
    ),
  ]);

  return (
    <>
      {memberTierError ? (
        <ErrorAlert />
      ) : (
        <MemberTier memberTier={memberTier} />
      )}
      {serialsError ? <ErrorAlert /> : <CustomerSerials serials={serials} />}
      {!memberTierError && (
        <>
          <TierRules memberTier={memberTier} />
          <TierUsage memberTier={memberTier} />
        </>
      )}
    </>
  );
};

export default AuthMemberTierPage;
