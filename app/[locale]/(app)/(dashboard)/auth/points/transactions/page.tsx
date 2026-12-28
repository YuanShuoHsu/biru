import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import Points from ".";
import { getPointsKey } from "./constants";
import CustomerSerials from "./CustomerSerials";
import MemberTier from "./MemberTier";

import ErrorAlert from "@/components/ErrorAlert";

import { resolvePagination } from "@/constants/pagination";

import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

import type { MyCustomerSerial } from "@/types/leaderboards";
import type { MyMemberTier, MyPoints } from "@/types/points";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/auth/points/transactions">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("points.transactions.label") };
};

const AuthPointsPage = async ({
  searchParams,
}: PageProps<"/[locale]/auth/points/transactions">) => {
  const [locale, { page: rawPage, pageSize: rawPageSize }] = await Promise.all([
    getLocale(),
    searchParams,
  ]);

  const { page, pageSize } = resolvePagination(rawPage, rawPageSize);

  if (
    (rawPage !== undefined && rawPage !== String(page)) ||
    (rawPageSize !== undefined && rawPageSize !== String(pageSize))
  ) {
    redirect({
      href: `/auth/points/transactions?${new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      })}`,
      locale,
    });
  }

  const reqHeaders = await headers();
  const requestHeaders = {
    cookie: reqHeaders.get("cookie") || "",
    ...(await clientIpHeaders()),
  };
  const [
    { data: points, error },
    { data: memberTier },
    { data: serials, error: serialsError },
  ] = await Promise.all([
    settle(
      fetcher<MyPoints>(getPointsKey(page, pageSize), {
        headers: requestHeaders,
      }),
    ),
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
  if (error) return <ErrorAlert />;

  const lastPage = Math.max(1, Math.ceil(points.transactionsTotal / pageSize));
  if (page > lastPage) {
    redirect({
      href: `/auth/points/transactions?${new URLSearchParams({
        page: String(lastPage),
        pageSize: String(pageSize),
      })}`,
      locale,
    });
  }

  return (
    <>
      {memberTier && <MemberTier memberTier={memberTier} />}
      {serialsError ? <ErrorAlert /> : <CustomerSerials serials={serials} />}
      <Points page={page} pageSize={pageSize} points={points} />
    </>
  );
};

export default AuthPointsPage;
