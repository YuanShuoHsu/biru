import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import Rewards from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { routing } from "@/i18n/routing";

import type { MyPoints, PublicRedeemableCoupons } from "@/types/points";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { getSession } from "@/utils/session";

export const generateMetadata = async ({
  params,
}: PageProps<"/[locale]/prepaid/rewards">): Promise<Metadata> => {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("store.label") };
};

const PrepaidRewardsPage = async () => {
  const [locale, reqHeaders] = await Promise.all([getLocale(), headers()]);
  const requestHeaders = {
    "Accept-Language": locale,
    cookie: reqHeaders.get("cookie") || "",
    ...(await clientIpHeaders()),
  };
  const session = await getSession();

  if (!session) {
    const { data: rewards, error } = await settle(
      fetcher<PublicRedeemableCoupons>("/api/points/redeemable-coupons", {
        headers: requestHeaders,
      }),
    );
    if (error) return <ErrorAlert />;

    return (
      <Rewards
        coupons={rewards.redeemableCoupons}
        points={null}
        validDays={rewards.redeemedCouponValidDays}
      />
    );
  }

  const { data: points, error } = await settle(
    fetcher<MyPoints>("/api/users/me/points", { headers: requestHeaders }),
  );
  if (error) return <ErrorAlert />;

  return (
    <Rewards
      coupons={points.redeemableCoupons}
      points={points}
      validDays={points.redeemedCouponValidDays}
    />
  );
};

export default PrepaidRewardsPage;
