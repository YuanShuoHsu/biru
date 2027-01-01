"use client";

// https://mui.com/material-ui/react-bottom-navigation/#fixed-positioning

import { useTranslations } from "next-intl";

import { BOTTOM_NAVIGATION_HEIGHT } from "@/constants/bottomNavigation";
import { ORDER_MODE } from "@/constants/orderMode";

import { useRoutes } from "@/hooks/useRoutes";

import { Link, usePathname } from "@/i18n/navigation";

import { Home } from "@mui/icons-material";
import {
  BottomNavigation,
  BottomNavigationAction,
  bottomNavigationActionClasses,
  type BottomNavigationProps,
  GlobalStyles,
  Paper,
  svgIconClasses,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const VOUCHER_PATHNAMES = ["/prepaid", "/rewards", "/vouchers"];
const PICKUP_PATHNAME = `/order/${ORDER_MODE.Pickup}`;

// 點餐、付款、登入與店內掃碼的頁面不列，避免誤觸而離開做到一半的流程
const VISIBLE_PATHNAMES = [
  "/",
  PICKUP_PATHNAME,
  ...VOUCHER_PATHNAMES,
  "/auth/member-barcode",
  "/auth/member-tier",
  "/auth/orders",
  "/auth/points/transactions",
  "/auth/referral",
  "/auth/settings",
  "/company/about",
  "/leaderboards",
];

const StyledPaper = styled(Paper)(({ theme }) => ({
  position: "sticky",
  bottom: 0,
  zIndex: theme.zIndex.appBar,
  paddingBottom: "env(safe-area-inset-bottom)",

  [theme.breakpoints.up("sm")]: {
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

const BottomNavigationBar = () => {
  const pathname = usePathname();

  const navItem = useRoutes();

  const tAppBar = useTranslations("appBar");
  const tHome = useTranslations("home");
  const tOrder = useTranslations("order");

  if (!VISIBLE_PATHNAMES.includes(pathname)) return null;

  const items = [
    { icon: Home, label: tHome("label"), path: "/", to: "/" },
    { ...navItem(PICKUP_PATHNAME), label: tOrder("label") },
    navItem("/vouchers"),
    navItem("/auth/member-barcode"),
  ];

  return (
    <StyledPaper elevation={4} square>
      <GlobalStyles
        styles={(theme) => ({
          [theme.breakpoints.down("sm")]: {
            ":root": {
              [BOTTOM_NAVIGATION_HEIGHT]: `calc(${theme.spacing(7)} + env(safe-area-inset-bottom))`,
            },
          },
        })}
      />
      <StyledBottomNavigation
        aria-label={tAppBar("bottomNavigation")}
        component="nav"
        showLabels
        value={VOUCHER_PATHNAMES.includes(pathname) ? "/vouchers" : pathname}
      >
        {items.map(({ icon: Icon, label, path, to }) => (
          <StyledBottomNavigationAction
            aria-current={path === pathname ? "page" : undefined}
            component={Link}
            href={to ?? "/"}
            icon={Icon && <Icon />}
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
