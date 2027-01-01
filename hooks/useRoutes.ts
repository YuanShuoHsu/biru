"use client";

import {
  type MessageKeys,
  type Messages,
  type NestedKeyOf,
  useTranslations,
} from "next-intl";
import { useSearchParams } from "next/navigation";

import { ORDER_MODE } from "@/constants/orderMode";
import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";

import { useOrganization } from "@/hooks/organizations";

import { usePathname } from "@/i18n/navigation";

import {
  AccountCircle,
  Apartment,
  Campaign,
  CardGiftcard,
  ConfirmationNumber,
  DeleteForever,
  DirectionsCar,
  Diversity3,
  Edit,
  Email,
  EmojiEvents,
  EventSeat,
  Gavel,
  GroupAdd,
  Handshake,
  History,
  HourglassTop,
  HelpOutlined,
  Info,
  LocalMall,
  LockReset,
  Login,
  Payment,
  PersonAdd,
  Pets,
  Policy,
  QrCode2,
  QrCodeScanner,
  ReceiptLong,
  Redeem,
  Restaurant,
  Security,
  Settings,
  ShoppingCart,
  SportsEsports,
  Stars,
  Storefront,
  TabletAndroid,
  Unsubscribe,
  WorkspacePremium,
} from "@mui/icons-material";
import type { SvgIconProps } from "@mui/material";

import type { NavItem } from "@/types/navItem";

import { getHref } from "@/utils/href";

type MessageKey = MessageKeys<Messages, NestedKeyOf<Messages>>;

type RouteQuery =
  | "back"
  | "orderId"
  | "organization"
  | "page"
  | "pageSize"
  | "partySize"
  | "redirectTo"
  | "tableNumber";

interface Route {
  children?: Route[];
  icon: React.ComponentType<SvgIconProps>;
  label?: MessageKey;
  query?: readonly RouteQuery[];
  segment: string;
  to?: string | null;
}

const storeRoute: Route = {
  children: [
    {
      icon: ShoppingCart,
      label: "order.mode.storeSlug.tableNumber.stepper.cart.label",
      segment: "cart",
    },
    {
      icon: Payment,
      label: "order.mode.storeSlug.tableNumber.stepper.checkout.label",
      segment: "checkout",
    },
    {
      icon: Pets,
      label: "order.mode.storeSlug.tableNumber.stepper.complete.label",
      segment: "complete",
    },
  ],
  icon: Storefront,
  query: ["partySize", "tableNumber"],
  segment: "[organizationSlug]",
};

const routes: Route[] = [
  {
    children: [
      {
        children: [storeRoute],
        icon: QrCodeScanner,
        label: "order.mode.counter.label",
        segment: ORDER_MODE.Counter,
        to: null,
      },
      {
        children: [storeRoute],
        icon: Restaurant,
        label: "order.mode.dineIn.label",
        segment: ORDER_MODE.DineIn,
        to: null,
      },
      {
        children: [storeRoute],
        icon: DirectionsCar,
        label: "order.mode.driveThru.label",
        segment: ORDER_MODE.DriveThru,
        to: null,
      },
      {
        children: [storeRoute],
        icon: LocalMall,
        label: "order.mode.pickup.label",
        segment: ORDER_MODE.Pickup,
      },
    ],
    icon: ShoppingCart,
    label: "order.label",
    segment: "order",
    to: null,
  },
  {
    children: [
      {
        icon: Storefront,
        query: ["orderId"],
        segment: "[organizationSlug]",
      },
    ],
    icon: ReceiptLong,
    label: "order.board.label",
    segment: "order-board",
  },
  {
    children: [
      {
        children: [
          {
            children: [
              { icon: Edit, label: "reservations.edit.label", segment: "edit" },
            ],
            icon: ConfirmationNumber,
            label: "reservations.reservation",
            segment: "[reservationId]",
          },
        ],
        icon: Storefront,
        segment: "[organizationSlug]",
      },
    ],
    icon: EventSeat,
    label: "reservations.label",
    segment: "reservations",
    to: null,
  },
  {
    children: [
      {
        children: [
          {
            icon: ConfirmationNumber,
            label: "waitlist.ticket.label",
            segment: "[ticketId]",
          },
        ],
        icon: Storefront,
        segment: "[organizationSlug]",
      },
    ],
    icon: HourglassTop,
    label: "waitlist.label",
    segment: "waitlist",
    to: null,
  },
  {
    children: [{ icon: Storefront, segment: "[organizationSlug]" }],
    icon: Campaign,
    label: "waitlist.board.label",
    segment: "waitlist-board",
  },
  {
    children: [
      {
        icon: CardGiftcard,
        label: "prepaid.purchase.label",
        segment: "[prepaidPlanId]",
      },
      {
        icon: CardGiftcard,
        label: "prepaid.complete.label",
        query: ["orderId"],
        segment: "complete",
      },
    ],
    icon: CardGiftcard,
    label: "prepaid.label",
    segment: "prepaid",
  },
  { icon: Stars, label: "auth.points.label", segment: "rewards" },
  {
    children: [
      {
        icon: Redeem,
        label: "auth.coupons.partnerOffer.label",
        segment: "claim",
      },
    ],
    icon: ConfirmationNumber,
    label: "auth.vouchers.label",
    segment: "vouchers",
  },
  {
    icon: EmojiEvents,
    label: "leaderboards.label",
    segment: "leaderboards",
  },
  {
    icon: Handshake,
    label: "partnerResults.label",
    segment: "partner-results",
  },
  {
    icon: SportsEsports,
    label: "game.label",
    segment: "game",
  },
  {
    children: [
      {
        icon: GroupAdd,
        label: "auth.acceptInvitation.label",
        segment: "accept-invitation",
      },
      {
        icon: DeleteForever,
        label: "auth.deleteAccount.label",
        segment: "delete-account",
      },
      {
        icon: HelpOutlined,
        label: "auth.forgotPassword.label",
        segment: "forgot-password",
      },
      {
        icon: QrCode2,
        label: "auth.memberBarcode.label",
        segment: "member-barcode",
      },
      {
        icon: WorkspacePremium,
        label: "auth.memberTier.label",
        segment: "member-tier",
      },
      {
        icon: ReceiptLong,
        label: "auth.orders.label",
        query: ["page", "pageSize"],
        segment: "orders",
      },
      {
        children: [
          {
            icon: History,
            label: "auth.points.transactions.label",
            query: ["page", "pageSize"],
            segment: "transactions",
          },
        ],
        icon: Stars,
        label: "auth.points.label",
        segment: "points",
        to: "/auth/points/transactions",
      },
      {
        icon: Diversity3,
        label: "auth.referral.label",
        segment: "referral",
      },
      {
        icon: LockReset,
        label: "auth.resetPassword.label",
        segment: "reset-password",
      },
      {
        icon: Settings,
        label: "auth.settings.label",
        segment: "settings",
      },
      {
        icon: Login,
        label: "auth.signIn.label",
        query: ["redirectTo"],
        segment: "sign-in",
      },
      {
        icon: PersonAdd,
        label: "auth.signUp.label",
        query: ["redirectTo"],
        segment: "sign-up",
      },
      {
        icon: TabletAndroid,
        label: "auth.tabletApproval.label",
        segment: "tablet-approval",
      },
      {
        icon: Security,
        label: "auth.twoFactor.label",
        segment: "two-factor",
      },
      {
        icon: Email,
        label: "auth.verifyEmail.label",
        segment: "verify-email",
      },
    ],
    icon: AccountCircle,
    label: "auth.label",
    segment: "auth",
    to: null,
  },
  {
    children: [
      { icon: Info, label: "company.about.label", segment: "about" },
      {
        icon: Gavel,
        label: "company.legal.terms.label",
        query: ["back", "redirectTo"],
        segment: "terms",
      },
      {
        icon: Policy,
        label: "company.legal.privacy.label",
        query: ["back", "redirectTo"],
        segment: "privacy",
      },
    ],
    icon: Apartment,
    label: "company.label",
    segment: "company",
    to: null,
  },
  {
    icon: Unsubscribe,
    label: "unsubscribe.label",
    segment: "unsubscribe",
  },
];

const findRoute = (path: string) => {
  let children: Route["children"] = routes;
  let matched: (Route & { param?: string }) | undefined;

  for (const segment of path.split("/").filter(Boolean)) {
    if (!children) return;

    const meta: Route | undefined =
      children.find((page) => page.segment === segment) ??
      children.find((page) => page.segment.startsWith("["));
    if (!meta) return;

    matched = {
      ...meta,
      ...(meta.segment.startsWith("[") && {
        param: meta.segment.slice(1, -1),
      }),
    };
    children = meta.children;
  }

  return matched;
};

export const useRoutes = () => {
  const t = useTranslations();
  const searchParams = useSearchParams();

  const organization = useOrganization();

  const labels: Partial<Record<string, string>> = {
    organizationSlug: organization?.name || "",
  };

  const pathname = usePathname();

  const values: Record<RouteQuery, string | null> = {
    back: pathname,
    orderId: searchParams.get("orderId"),
    organization: searchParams.get("organization"),
    page: DEFAULT_PAGINATION_QUERY.page,
    pageSize: DEFAULT_PAGINATION_QUERY.pageSize,
    partySize: searchParams.get("partySize"),
    redirectTo:
      searchParams.get("redirectTo") ||
      getHref(pathname, Object.fromEntries(searchParams)),
    tableNumber: searchParams.get("tableNumber"),
  };

  const buildHref = (href: string, query = findRoute(href)?.query) => {
    if (!query) return href;

    return getHref(
      href,
      Object.fromEntries(query.map((key) => [key, values[key]])),
    );
  };

  return (path: string): NavItem => {
    const { icon, label, param, query, to } = findRoute(path) ?? {};
    const target = to === null ? undefined : (to ?? path);

    return {
      icon,
      label:
        (param && labels[param]) ??
        (label && t(label)) ??
        path.split("/").at(-1),
      path,
      to: target && buildHref(target, target === path ? query : undefined),
    };
  };
};

export const useRouteSegments = (onlyOrganizationSlug?: string) => {
  const navItem = useRoutes();

  const pathnames = usePathname().split("/").filter(Boolean);

  return pathnames.map((_, index) => {
    const item = navItem(`/${pathnames.slice(0, index + 1).join("/")}`);
    // 只有一間門市時，選門市的頁面會直接轉回這間門市
    const returnsHere =
      !!onlyOrganizationSlug && pathnames[index + 1] === onlyOrganizationSlug;

    return returnsHere ? { ...item, to: undefined } : item;
  });
};
