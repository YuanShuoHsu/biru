"use client";

import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

const VoucherTabs = () => {
  const tPrepaid = useTranslations("prepaid");

  return (
    <RouteTabs
      ariaLabel={tPrepaid("tabsLabel")}
      tabs={[{ path: "/prepaid" }, { path: "/rewards" }, { path: "/vouchers" }]}
    />
  );
};

export default VoucherTabs;
