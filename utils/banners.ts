import { cacheLife } from "next/cache";

import { fetcher } from "./fetcher";

import type { Locale } from "@/i18n/routing";

import type { Banner } from "@/types/banners";

export const getBanners = async (locale: Locale) => {
  "use cache";
  cacheLife("storefront");

  return fetcher<Banner[]>(`/api/banners/active?lang=${locale}`);
};
