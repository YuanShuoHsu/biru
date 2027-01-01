"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import TabletAppBar from "./TabletAppBar";
import TabletIdleDialog from "./TabletIdleDialog";
import TabletPairing from "./TabletPairing";

import { DashboardStack } from "@/app/[locale]/(app)/(dashboard)/styled";

import CustomizedDialogs from "@/components/CustomizedDialogs";
import ErrorAlert from "@/components/ErrorAlert";
import SwipeBackHint from "@/components/SwipeBackHint";

import {
  TABLET_IDLE_MS,
  TABLET_PATH,
  TABLET_PAYMENT_IDLE_MS,
} from "@/constants/tablet";

import { useCurrentTablet } from "@/hooks/useCurrentTablet";
import { useWakeLock } from "@/hooks/useWakeLock";

import { usePathname } from "@/i18n/navigation";

import { CircularProgress, Container, CssBaseline } from "@mui/material";
import { styled } from "@mui/material/styles";

import { TabletProvider } from "@/providers/tablet-provider";

import { restartTablet } from "@/utils/tablet";

const StyledMain = styled("main")(({ theme }) => ({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  paddingBottom: "env(safe-area-inset-bottom)",
  backgroundColor: theme.vars.palette.background.default,
}));

const CenterContainer = styled(Container)(({ theme }) => ({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  justifyContent: "center",
  paddingBlock: theme.spacing(2),
}));

const StyledContainer = styled(Container)({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  paddingLeft: "env(safe-area-inset-left)",
  paddingRight: "env(safe-area-inset-right)",
});

const StyledCircularProgress = styled(CircularProgress)({
  alignSelf: "center",
});

interface TabletShellProps {
  children: React.ReactNode;
}

const TabletShell = ({ children }: TabletShellProps) => {
  const [isPaying, setIsPaying] = useState(false);

  const { confirmTablet, error, mutate, tablet } = useCurrentTablet();

  const pathname = usePathname();

  const tCommon = useTranslations("common");

  useWakeLock();

  const isRevoked = tablet === null && pathname !== TABLET_PATH;

  useEffect(() => {
    if (isRevoked) restartTablet();
  }, [isRevoked]);

  // Safari 從螢幕邊緣滑回上一頁時會還原整個畫面，連同前一位客人填的內容
  useEffect(() => {
    const handlePageShow = ({ persisted }: PageTransitionEvent) => {
      if (persisted) restartTablet();
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  return (
    <StyledMain>
      <CssBaseline />
      {tablet ? (
        <TabletProvider value={{ restart: restartTablet, setIsPaying, tablet }}>
          <TabletAppBar />
          <StyledContainer disableGutters>
            <DashboardStack>{children}</DashboardStack>
          </StyledContainer>
          <TabletIdleDialog
            idleMs={isPaying ? TABLET_PAYMENT_IDLE_MS : TABLET_IDLE_MS}
          />
          <SwipeBackHint />
          <CustomizedDialogs />
        </TabletProvider>
      ) : (
        <CenterContainer maxWidth="sm">
          {tablet === null && !isRevoked ? (
            <TabletPairing confirmTablet={confirmTablet} />
          ) : error ? (
            <ErrorAlert onRetry={() => mutate()} />
          ) : (
            <StyledCircularProgress aria-label={tCommon("loading")} />
          )}
        </CenterContainer>
      )}
    </StyledMain>
  );
};

export default TabletShell;
