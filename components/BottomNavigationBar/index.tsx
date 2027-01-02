"use client";

// https://mui.com/material-ui/react-bottom-navigation/#fixed-positioning

import { useTranslations } from "next-intl";

import CartBadge from "@/components/CartBadge";
import MemberLink from "@/components/MemberLink";
import UnseenVouchersBadge from "@/components/UnseenVouchersBadge";

import {
  BOTTOM_BAR_SELECTOR,
  BOTTOM_NAVIGATION_ACTIONS_HEIGHT,
  BOTTOM_NAVIGATION_HEIGHT,
  CHECKOUT_SELECTOR,
} from "@/constants/bottomNavigation";
import { ORDER_MODE } from "@/constants/orderMode";
import { SCROLL_TRIGGER_THRESHOLD } from "@/constants/scroll";

import {
  useOrderEntryPath,
  useOrderEntryQuantity,
} from "@/hooks/useOrderEntryPath";
import { useRoutes } from "@/hooks/useRoutes";

import { usePathname } from "@/i18n/navigation";

import { Home } from "@mui/icons-material";
import {
  badgeClasses,
  BottomNavigation,
  BottomNavigationAction,
  bottomNavigationActionClasses,
  type BottomNavigationProps,
  GlobalStyles,
  Paper,
  svgIconClasses,
  useScrollTrigger,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const VOUCHERS_PATHNAME = "/vouchers";
const VOUCHER_PATHNAMES = ["/prepaid", "/rewards", VOUCHERS_PATHNAME];
const PICKUP_PATHNAME = `/order/${ORDER_MODE.Pickup}`;

// 準備結帳或正在結帳時不顯示，避免誤觸而離開
const HIDDEN_PATHNAMES =
  /^(\/order\/[^/]+\/[^/]+\/checkout$|\/prepaid\/(?!complete$))/;

const HEIGHT = `calc(${BOTTOM_NAVIGATION_ACTIONS_HEIGHT}px + env(safe-area-inset-bottom))`;

const StyledPaper = styled(Paper, {
  shouldForwardProp: (prop) => prop !== "trigger",
})<{ trigger: boolean }>(({ theme, trigger }) => ({
  position: "sticky",
  bottom: trigger ? `calc(-1 * ${HEIGHT})` : 0,
  zIndex: theme.zIndex.appBar,
  paddingBottom: "env(safe-area-inset-bottom)",
  transition: theme.transitions.create("bottom"),

  [theme.breakpoints.up("sm")]: {
    display: "none",
  },

  [`body:has(${BOTTOM_BAR_SELECTOR}, ${CHECKOUT_SELECTOR}) &`]: {
    display: "none",
  },
}));

const StyledBottomNavigation = styled(BottomNavigation)<
  BottomNavigationProps<"nav">
>({
  backgroundColor: "transparent",
});

const StyledBottomNavigationAction = styled(BottomNavigationAction)(
  ({ theme }) => ({
    minWidth: "max-content",
    padding: theme.spacing(0, 0.5),

    [`& .${bottomNavigationActionClasses.label}, & .${bottomNavigationActionClasses.label}.${bottomNavigationActionClasses.selected}`]:
      {
        fontSize: theme.typography.caption.fontSize,
        whiteSpace: "nowrap",
      },

    [`& .${badgeClasses.badge}`]: {
      top: theme.spacing(0.5),
      left: `calc(100% - ${theme.spacing(2)} - 10px)`,
    },

    [`& .${svgIconClasses.root}`]: {
      boxSizing: "content-box",
      padding: theme.spacing(0.25, 2),
      borderRadius: theme.spacing(2),
    },

    [`&.${bottomNavigationActionClasses.selected} .${svgIconClasses.root}`]: {
      backgroundColor: `color-mix(in srgb, ${theme.vars.palette.primary.main} 24%, transparent)`,
    },

    [`& .${bottomNavigationActionClasses.label}.${bottomNavigationActionClasses.selected}`]:
      {
        fontWeight: "bold",
      },
  }),
) as typeof BottomNavigationAction;

const StyledCartBadge = styled(CartBadge)(({ theme }) => ({
  [`& .${badgeClasses.badge}`]: {
    right: "auto",
    boxSizing: "content-box",
    minWidth: 10,
    height: 18,
    padding: theme.spacing(0, 0.5),
    borderRadius: 11,
    border: `2px solid ${theme.vars.palette.background.paper}`,
    transform: "translateY(-50%)",

    [`&.${badgeClasses.invisible}`]: {
      visibility: "hidden",
    },
  },
}));

const BottomNavigationBar = () => {
  const pathname = usePathname();

  const trigger = useScrollTrigger({
    threshold: SCROLL_TRIGGER_THRESHOLD,
  });

  const navItem = useRoutes();
  const getOrderEntryPath = useOrderEntryPath();
  const orderEntryQuantity = useOrderEntryQuantity();

  const tAppBar = useTranslations("appBar");
  const tHome = useTranslations("home");
  const tOrder = useTranslations("order");

  if (
    process.env.NEXT_PUBLIC_MAINTENANCE === "true" ||
    HIDDEN_PATHNAMES.test(pathname)
  )
    return null;

  const getSelectedPath = () => {
    if (pathname.startsWith("/order/")) return PICKUP_PATHNAME;
    if (VOUCHER_PATHNAMES.includes(pathname)) return VOUCHERS_PATHNAME;
    return pathname;
  };

  const items = [
    { icon: Home, label: tHome("label"), path: "/", to: "/" },
    {
      ...navItem(PICKUP_PATHNAME),
      label: tOrder("label"),
      to: getOrderEntryPath(),
    },
    navItem(VOUCHERS_PATHNAME),
    navItem("/auth/orders"),
  ];

  return (
    <StyledPaper elevation={4} square trigger={trigger}>
      <GlobalStyles
        styles={(theme) => ({
          [theme.breakpoints.down("sm")]: {
            [`:root:not(:has(${BOTTOM_BAR_SELECTOR}, ${CHECKOUT_SELECTOR}))`]: {
              [BOTTOM_NAVIGATION_HEIGHT]: trigger ? "0px" : HEIGHT,
            },
          },
        })}
      />
      <StyledBottomNavigation
        aria-label={tAppBar("bottomNavigation")}
        component="nav"
        showLabels
        value={getSelectedPath()}
      >
        {items.map(({ icon: Icon, label, path, to }) => (
          <StyledBottomNavigationAction
            aria-label={
              path === PICKUP_PATHNAME && orderEntryQuantity > 0
                ? `${label} ${tOrder("cart.quantity", { count: orderEntryQuantity })}`
                : undefined
            }
            aria-current={path === pathname ? "page" : undefined}
            component={MemberLink}
            href={to ?? "/"}
            icon={
              Icon &&
              (path === VOUCHERS_PATHNAME ? (
                <UnseenVouchersBadge>
                  <Icon />
                </UnseenVouchersBadge>
              ) : path === PICKUP_PATHNAME ? (
                <StyledCartBadge
                  badgeContent={orderEntryQuantity}
                  needsAdjustment={false}
                >
                  <Icon />
                </StyledCartBadge>
              ) : (
                <Icon />
              ))
            }
            key={path}
            label={label}
            value={path}
          />
        ))}
      </StyledBottomNavigation>
    </StyledPaper>
  );
};

export default BottomNavigationBar;
