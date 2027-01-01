// https://mui.com/material-ui/react-app-bar/#system-HideAppBar.tsx

"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import AccountMenu from "./AccountMenu";
import CartIconButton from "./CartIconButton";
import LanguageMenu from "./LanguageMenu";
import ThemeSwitcher from "./ThemeSwitcher";

import BrandMark from "@/components/BrandMark";

import {
  APP_BAR_TOOLBAR_HEIGHT,
  APP_BAR_TOOLBAR_HEIGHT_SM_UP,
  APP_BAR_TOOLBAR_HEIGHT_XS_UP_LANDSCAPE,
} from "@/constants/appBar";
import { SCROLL_TRIGGER_THRESHOLD } from "@/constants/scroll";

import { usePathname } from "@/i18n/navigation";

import { Menu } from "@mui/icons-material";
import {
  AppBar,
  IconButton,
  Stack,
  Toolbar,
  useScrollTrigger,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useToggleDrawer } from "@/utils/drawer";

const StyledAppBar = styled(AppBar, {
  shouldForwardProp: (prop) => prop !== "trigger",
})<{ trigger: boolean }>(({ theme, trigger }) => ({
  top: trigger ? -APP_BAR_TOOLBAR_HEIGHT : 0,
  paddingLeft: "env(safe-area-inset-left)",
  paddingRight: "env(safe-area-inset-right)",
  backgroundImage: "none",
  transition: theme.transitions.create("top"),

  // 選單或彈窗開著時，MUI 隱藏捲軸並在 body 右側留白，不補滿會在右上角露出缺口
  'body[style*="overflow: hidden"] &': {
    width: "100vw",
  },

  [`${theme.breakpoints.up("xs")} and (orientation: landscape)`]: {
    top: trigger ? -APP_BAR_TOOLBAR_HEIGHT_XS_UP_LANDSCAPE : 0,
  },

  [theme.breakpoints.up("sm")]: {
    top: trigger ? -APP_BAR_TOOLBAR_HEIGHT_SM_UP : 0,
  },
}));

const StyledToolbar = styled(Toolbar)(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StartStack = styled(Stack)(({ theme }) => ({
  minWidth: 0,
  flexDirection: "row",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const EndStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),

  [theme.breakpoints.down("sm")]: {
    gap: 0,
  },
}));

const HideAppBar = () => {
  const pathname = usePathname();

  const trigger = useScrollTrigger({
    threshold: SCROLL_TRIGGER_THRESHOLD,
  });

  const toggleDrawer = useToggleDrawer();

  const tAppBar = useTranslations("appBar");

  const isMaintenanceMode = process.env.NEXT_PUBLIC_MAINTENANCE === "true";

  return (
    <StyledAppBar className="mui-fixed" position="sticky" trigger={trigger}>
      <StyledToolbar>
        <StartStack>
          {!isMaintenanceMode && (
            <IconButton
              aria-label={tAppBar("openNavigation")}
              color="inherit"
              edge="start"
              onClick={toggleDrawer("nav", true)}
            >
              <Menu />
            </IconButton>
          )}
          <BrandMark />
        </StartStack>
        <EndStack direction="row">
          <ThemeSwitcher />
          <Suspense>
            <LanguageMenu />
          </Suspense>
          {!isMaintenanceMode && (
            <Suspense>
              <AccountMenu />
            </Suspense>
          )}
          {pathname.startsWith("/order/") && <CartIconButton />}
        </EndStack>
      </StyledToolbar>
    </StyledAppBar>
  );
};

export default HideAppBar;
