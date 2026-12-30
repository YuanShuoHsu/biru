import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import PartnerResults from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { routing } from "@/i18n/routing";

import { Alert } from "@mui/material";

import type { PartnerResults as PartnerResultsType } from "@/types/partners";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/partner-results">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tPartnerResults = await getTranslations({
    locale,
    namespace: "partnerResults",
  });

  return {
    robots: { follow: false, index: false },
    title: tPartnerResults("label"),
  };
};

const PartnerResultsPage = async ({
  searchParams,
}: PageProps<"/[locale]/partner-results">) => {
  const [headers, tPartnerResults, { token }] = await Promise.all([
    clientIpHeaders(),
    getTranslations("partnerResults"),
    searchParams,
  ]);
  const { data: results, error } =
    typeof token === "string" && token
      ? await settle(
          fetcher<PartnerResultsType>(
            `/api/partner-results/${encodeURIComponent(token)}`,
            { cache: "no-store", headers },
          ),
        )
      : { data: undefined, error: undefined };
  if (error && error.status !== 404) return <ErrorAlert />;

  return results ? (
    <PartnerResults results={results} />
  ) : (
    <Alert severity="warning">{tPartnerResults("invalid")}</Alert>
  );
};

export default PartnerResultsPage;
