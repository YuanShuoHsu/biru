"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import BottomNavigationBar from "@/components/BottomNavigationBar";
import CustomizedDialogs from "@/components/CustomizedDialogs";
import HideAppBar from "@/components/HideAppBar";
import ScrollTop from "@/components/ScrollTop";
import SwipeBackHint from "@/components/SwipeBackHint";
import TemporaryDrawer from "@/components/TemporaryDrawer";

import { KeyboardArrowUp } from "@mui/icons-material";
import { Box, Container, CssBaseline, Fab, Toolbar } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledBox = styled(Box)(({ theme }) => ({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  backgroundColor: theme.vars.palette.background.default,
}));

const StyledContainer = styled(Container)({
  flex: 1,
  display: "flex",
  flexDirection: "column",
});

import { useAuthStore } from "@/providers/auth-store-provider";

interface AppProps {
  children: React.ReactNode;
}

const App = ({ children }: AppProps) => {
  const userId = useAuthStore((state) => state.session?.user.id);

  const tAppBar = useTranslations("appBar");

  return (
    <StyledBox>
      <CssBaseline />
      <HideAppBar />
      <TemporaryDrawer />
      <Toolbar id="back-to-top-anchor" />
      <StyledContainer disableGutters>{children}</StyledContainer>
      <ScrollTop>
        <Fab aria-label={tAppBar("scrollToTop")} size="small">
          <KeyboardArrowUp />
        </Fab>
      </ScrollTop>
      <Suspense>
        <SwipeBackHint key={userId} userId={userId} />
      </Suspense>
      <Suspense>
        <BottomNavigationBar />
      </Suspense>
      <CustomizedDialogs />
    </StyledBox>
  );
};

export default App;
