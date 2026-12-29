"use client";

import { useTranslations } from "next-intl";

import { useLogoutNavItem } from "@/hooks/useAuth";
import { useReferralOffer } from "@/hooks/useReferralOffer";
import { useRoutes } from "@/hooks/useRoutes";

import { PersonAdd } from "@mui/icons-material";

import type { NavItem, Slot } from "@/types/navItem";

export const useAccountNavItems = (divider: Slot): NavItem[] => {
  const navItem = useRoutes();

  const referralOffer = useReferralOffer();

  const addAccountItem = useAddAccountNavItem();
  const logoutItem = useLogoutNavItem();

  return [
    navItem("/auth/member-barcode"),
    navItem("/auth/member-tier"),
    navItem("/auth/orders"),
    navItem("/auth/coupons"),
    navItem("/auth/prepaid-tickets"),
    navItem("/auth/points"),
    ...(referralOffer ? [navItem("/auth/referral")] : []),
    navItem("/game"),
    { slot: divider },
    navItem("/auth/settings"),
    logoutItem,
    { slot: divider },
    addAccountItem,
  ];
};

export const useAddAccountNavItem = (): NavItem => {
  const tAuth = useTranslations("auth");

  const navItem = useRoutes();

  return {
    ...navItem("/auth/sign-in"),
    icon: PersonAdd,
    label: tAuth("addAccount.label"),
  };
};
