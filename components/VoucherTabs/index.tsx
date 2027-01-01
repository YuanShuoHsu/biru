"use client";

import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";
import UnseenVouchersBadge from "@/components/UnseenVouchersBadge";

import { badgeClasses } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledUnseenVouchersBadge = styled(UnseenVouchersBadge)(({ theme }) => ({
  [`& .${badgeClasses.badge}`]: {
    top: theme.spacing(-1.5),
    right: theme.spacing(-0.5),
    left: "auto",
  },

  [`& .${badgeClasses.badge} > span`]: {
    borderColor: theme.vars.palette.background.default,
  },
}));

const VoucherTabs = () => {
  const tAuth = useTranslations("auth");
  const tPrepaid = useTranslations("prepaid");

  return (
    <RouteTabs
      ariaLabel={tPrepaid("tabsLabel")}
      tabs={[
        { path: "/prepaid" },
        { path: "/rewards" },
        {
          label: (
            <StyledUnseenVouchersBadge>
              {tAuth("vouchers.label")}
            </StyledUnseenVouchersBadge>
          ),
          path: "/vouchers",
        },
      ]}
    />
  );
};

export default VoucherTabs;
