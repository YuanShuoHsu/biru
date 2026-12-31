import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import PartnerOffer from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { routing } from "@/i18n/routing";

import { Alert } from "@mui/material";

import type { PublicPartnerCode } from "@/types/partners";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/vouchers/claim">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return {
    robots: { follow: true, index: false },
    title: tAuth("coupons.partnerOffer.label"),
  };
};

const VouchersClaimPage = async ({
  searchParams,
}: PageProps<"/[locale]/vouchers/claim">) => {
  const [locale, reqHeaders, ipHeaders, tAuth, { code }] = await Promise.all([
    getLocale(),
    headers(),
    clientIpHeaders(),
    getTranslations("auth"),
    searchParams,
  ]);
  const partnerCode = typeof code === "string" ? code.trim() : "";
  const { data: offer, error } = partnerCode
    ? await settle(
        fetcher<PublicPartnerCode>(
          `/api/partner-codes/${encodeURIComponent(partnerCode)}?lang=${locale}`,
          { headers: { cookie: reqHeaders.get("cookie") || "", ...ipHeaders } },
        ),
      )
    : { data: undefined, error: undefined };
  if (error && error.status !== 404) return <ErrorAlert />;

  return offer ? (
    <PartnerOffer offer={offer} />
  ) : (
    <Alert severity="warning">{tAuth("coupons.partnerOffer.invalid")}</Alert>
  );
};

export default VouchersClaimPage;
