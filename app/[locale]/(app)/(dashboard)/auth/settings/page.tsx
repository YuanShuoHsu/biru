import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { SWRConfig, unstable_serialize } from "swr";

import Settings from ".";

import { routing } from "@/i18n/routing";

import { authClient } from "@/lib/auth-client";

import type { LinkProvidersResponse } from "@/types/linkProviders";

import { listAccountsKey, listOrganizationsKey } from "@/utils/auth";
import { forwardClientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { getSession } from "@/utils/session";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/auth/settings">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("settings.label") };
};

const AuthSettingsPage = async ({
  searchParams,
}: PageProps<"/[locale]/auth/settings">) => {
  const [reqHeaders, { reason }] = await Promise.all([headers(), searchParams]);
  const authHeaders = {
    ...Object.fromEntries(reqHeaders),
    ...forwardClientIpHeaders(reqHeaders),
  };
  const [
    session,
    { data: accounts },
    { data: organizations },
    { data: linkProviders },
  ] = await Promise.all([
    getSession(),
    authClient.listAccounts({ fetchOptions: { headers: authHeaders } }),
    authClient.organization.list({
      fetchOptions: { headers: authHeaders },
    }),
    settle(
      fetcher<LinkProvidersResponse>("/api/users/me/link-providers", {
        headers: {
          cookie: reqHeaders.get("cookie") || "",
          ...forwardClientIpHeaders(reqHeaders),
        },
      }),
    ),
  ]);

  const fallback = session
    ? {
        [unstable_serialize([listAccountsKey, session.user.id])]: accounts,
        [unstable_serialize([listOrganizationsKey, session.user.id])]:
          organizations,
      }
    : {};

  return (
    <SWRConfig value={{ fallback }}>
      <Settings
        linkProviders={linkProviders?.providers ?? ["google"]}
        twoFactorRequired={reason === "twoFactorRequired"}
      />
    </SWRConfig>
  );
};

export default AuthSettingsPage;
