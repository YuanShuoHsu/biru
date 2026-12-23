// https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/start_url

import { getTranslations } from "next-intl/server";

import manifest from "../manifest";

import { TABLET_PATH } from "@/constants/tablet";

import { routing } from "@/i18n/routing";

export const GET = async () => {
  const locale = routing.defaultLocale;
  const tTablet = await getTranslations({ locale, namespace: "tablet" });

  const name = tTablet("title");

  return Response.json(
    {
      ...manifest(),
      description: name,
      name,
      short_name: name,
      start_url: `/${locale}${TABLET_PATH}`,
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
};
