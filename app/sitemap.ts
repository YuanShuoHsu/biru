// https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap

import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";

import { ORDER_MODE } from "@/constants/orderMode";

import { routing } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getOrganizations } from "@/utils/organizations";
import { getSiteMeta } from "@/utils/siteMeta";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife({ revalidate: 3600 });

  const { isBlockedHost, siteUrl } = getSiteMeta();

  if (isBlockedHost) return [];

  // sitemap 在 build 時預先產生，API 連不到時若丟出錯誤會讓整個 build 失敗
  const { data: organizations = [] } = await settle(getOrganizations());

  const pathnames = [
    "",
    "/company/about",
    "/company/privacy",
    "/company/terms",
    `/order/${ORDER_MODE.Pickup}`,
    ...organizations.map(({ slug }) => `/order/${ORDER_MODE.Pickup}/${slug}`),
  ];

  return pathnames.flatMap((pathname) => {
    const alternates = {
      ...Object.fromEntries(
        routing.locales.map((locale) => [
          locale,
          `${siteUrl}/${locale}${pathname}`,
        ]),
      ),
      "x-default": `${siteUrl}/${routing.defaultLocale}${pathname}`,
    };

    return routing.locales.map((locale) => ({
      url: `${siteUrl}/${locale}${pathname}`,
      alternates: {
        languages: alternates,
      },
    }));
  });
}
