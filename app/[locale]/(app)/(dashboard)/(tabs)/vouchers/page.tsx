import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import Coupons from ".";
import PrepaidTickets from "./PrepaidTickets";
import ViewedMarker from "./ViewedMarker";

import ErrorAlert from "@/components/ErrorAlert";

import { routing } from "@/i18n/routing";

import type { MyClaimableCoupon, MyCoupon } from "@/types/coupons";
import type { MyPrepaidPurchase } from "@/types/prepaidPlans";

import { clientIpHeaders } from "@/utils/clientIp";
import { couponValidUntil } from "@/utils/couponValidity";
import { fetcher, settle } from "@/utils/fetcher";
import { PREPAID_PURCHASES_KEY } from "@/utils/prepaidTickets";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/vouchers">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return {
    robots: { follow: true, index: false },
    title: tAuth("vouchers.label"),
  };
};

const VouchersPage = async () => {
  const [locale, reqHeaders] = await Promise.all([getLocale(), headers()]);
  const requestHeaders = {
    cookie: reqHeaders.get("cookie") || "",
    ...(await clientIpHeaders()),
  };
  const [
    { data: claimableCoupons, error: claimableError },
    { data: coupons, error },
    { data: purchases, error: purchasesError },
  ] = await Promise.all([
    settle(
      fetcher<MyClaimableCoupon[]>(
        `/api/users/me/coupons/claimable?lang=${locale}`,
        {
          headers: requestHeaders,
        },
      ),
    ),
    settle(
      fetcher<MyCoupon[]>(`/api/users/me/coupons?lang=${locale}`, {
        headers: requestHeaders,
      }),
    ),
    settle(
      fetcher<MyPrepaidPurchase[]>(PREPAID_PURCHASES_KEY, {
        headers: requestHeaders,
      }),
    ),
  ]);
  if (claimableError || error || purchasesError) return <ErrorAlert />;

  const availableCoupons = coupons.filter(({ coupon, expiresAt, usedAt }) => {
    const validUntil = couponValidUntil(coupon.validThrough, expiresAt);

    return (
      !usedAt && coupon.isActive && (!validUntil || validUntil >= new Date())
    );
  });

  return (
    <>
      <ViewedMarker viewedAt={new Date().toISOString()} />
      <PrepaidTickets purchases={purchases} />
      <Coupons claimableCoupons={claimableCoupons} coupons={availableCoupons} />
    </>
  );
};

export default VouchersPage;
