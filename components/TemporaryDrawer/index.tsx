"use client";

// https://mui.com/material-ui/react-drawer/#TemporaryDrawer.tsx

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import NestedList from "./NestedList";

import BrandMark from "@/components/BrandMark";

import { Close } from "@mui/icons-material";
import { AppBar, Box, Drawer, IconButton, Toolbar } from "@mui/material";
import { keyframes, styled } from "@mui/material/styles";

import { useDrawerStore } from "@/providers/drawer-store-provider";

import { useToggleDrawer } from "@/utils/drawer";

const StyledBox = styled(Box)({
  width: "calc(250px + env(safe-area-inset-left))",
  height: "100%",
  display: "flex",
  flexDirection: "column",
});

const peek = keyframes({
  from: { transform: "translateY(100%)" },
});

const StyledAppBar = styled(AppBar)({
  backgroundImage: "none",
  paddingLeft: "env(safe-area-inset-left)",
}) as typeof AppBar;

const StyledToolbar = styled(Toolbar, {
  shouldForwardProp: (prop) => prop !== "open",
})<{ open: boolean }>(({ open, theme }) => ({
  gap: theme.spacing(1),

  ...(open && {
    "@media (prefers-reduced-motion: no-preference)": {
      "& :has(> img)": {
        overflow: "hidden",
        borderRadius: "22.5%",
        backgroundColor: "#FAF7F1",
      },
      "& img": {
        animation: `${peek} 450ms cubic-bezier(0.34, 1.4, 0.64, 1) ${theme.transitions.duration.enteringScreen}ms backwards`,
      },
    },
  }),
}));

const ScrollBox = styled(Box)({
  minHeight: 0,
  flex: 1,
  overflowY: "auto",
  paddingBottom: "env(safe-area-inset-bottom)",
  paddingLeft: "env(safe-area-inset-left)",
});

const TemporaryDrawer = () => {
  const { drawer } = useDrawerStore((state) => state);
  const open = drawer.nav;

  const toggleDrawer = useToggleDrawer();
  const handleClose = toggleDrawer("nav", false);
  const handleContentClick = ({ target }: React.MouseEvent<HTMLElement>) => {
    if ((target as Element).closest("a, button, [role='button']")) {
      handleClose();
    }
  };

  const tAppBar = useTranslations("appBar");

  return (
    <Drawer
      ModalProps={{ keepMounted: true }}
      onClose={handleClose}
      open={open}
    >
      <StyledBox onClick={handleContentClick} role="presentation">
        <StyledAppBar component="div" position="sticky">
          <StyledToolbar open={open}>
            <IconButton
              aria-label={tAppBar("closeNavigation")}
              color="inherit"
              edge="start"
            >
              <Close />
            </IconButton>
            <BrandMark />
          </StyledToolbar>
        </StyledAppBar>
        <ScrollBox>
          <Suspense>
            <NestedList />
          </Suspense>
        </ScrollBox>
      </StyledBox>
    </Drawer>
  );
};

export default TemporaryDrawer;
