import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import Home from ".";

import JsonLd from "@/components/JsonLd";

import { ORDER_MODE } from "@/constants/orderMode";

import type { Locale } from "@/i18n/routing";

import { getBanners } from "@/utils/banners";
import { settle } from "@/utils/fetcher";
import { buildOrganization } from "@/utils/jsonLd";
import { buildMetadata } from "@/utils/metadata";
import { getOpenOrganizations } from "@/utils/organizations";
import { getSignatureItems } from "@/utils/signatureItems";

interface HomePageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: HomePageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tMetadata = await getTranslations({ locale, namespace: "metadata" });

  return buildMetadata({
    description: tMetadata("home.description"),
    locale,
    pathname: "",
    title: tMetadata("home.title"),
    titleAbsolute: true,
  });
};

const HomePage = async ({ params }: HomePageProps) => {
  const { locale } = await params;
  const [{ data: banners = [] }, { data: organizations = [], error }] =
    await Promise.all([
      settle(getBanners(locale)),
      settle(getOpenOrganizations()),
    ]);

  const menuOrganization = organizations.find(({ comingSoon }) => !comingSoon);
  const { data: signatureItems = [] } = menuOrganization
    ? await settle(getSignatureItems(menuOrganization.id, locale))
    : {};

  return (
    <>
      <JsonLd data={buildOrganization(locale)} />
      <Home
        banners={banners}
        isComingSoon={!error && !menuOrganization}
        isStoresFailed={!!error}
        menuHref={`/order/${ORDER_MODE.Pickup}/${menuOrganization?.slug}`}
        organizations={organizations}
        signatureItems={signatureItems}
      />
    </>
  );
};

export default HomePage;
