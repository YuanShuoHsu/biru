import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import PrepaidTickets from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { routing } from "@/i18n/routing";

import type { MyPrepaidPurchase } from "@/types/prepaidPlans";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { PREPAID_PURCHASES_KEY } from "@/utils/prepaidTickets";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/auth/prepaid-tickets">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tPrepaid = await getTranslations({ locale, namespace: "prepaid" });

  return { title: tPrepaid("tickets.label") };
};

const AuthPrepaidTicketsPage = async () => {
  const reqHeaders = await headers();

  const { data: purchases, error } = await settle(
    fetcher<MyPrepaidPurchase[]>(PREPAID_PURCHASES_KEY, {
      headers: {
        cookie: reqHeaders.get("cookie") || "",
        ...(await clientIpHeaders()),
      },
    }),
  );
  if (error) return <ErrorAlert />;

  return <PrepaidTickets purchases={purchases} />;
};

export default AuthPrepaidTicketsPage;
