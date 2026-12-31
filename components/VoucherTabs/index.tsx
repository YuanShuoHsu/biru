"use client";

import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

const VoucherTabs = () => {
  const tPrepaid = useTranslations("prepaid");

  return (
    <RouteTabs
      ariaLabel={tPrepaid("tabs.label")}
      tabs={[
        { label: tPrepaid("tabs.buy"), path: "/prepaid" },
        { path: "/prepaid/rewards" },
        { path: "/auth/coupons" },
      ]}
    />
  );
};

export default VoucherTabs;
