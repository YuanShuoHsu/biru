"use client";

import { useLocale } from "next-intl";

import TabletOrderHome from "./TabletOrderHome";

import { TABLET_WAITLIST_PATH } from "@/constants/tablet";

import { redirect } from "@/i18n/navigation";

import { useTablet } from "@/providers/tablet-provider";

const Tablet = () => {
  const tablet = useTablet()?.tablet;

  const locale = useLocale();

  if (!tablet) return null;

  if (tablet.purpose === "waitlist")
    return redirect({
      href: `${TABLET_WAITLIST_PATH}/${tablet.organizationSlug}`,
      locale,
    });

  return <TabletOrderHome tablet={tablet} />;
};

export default Tablet;
