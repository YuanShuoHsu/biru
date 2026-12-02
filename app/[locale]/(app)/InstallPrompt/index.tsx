// https://nextjs.org/docs/app/guides/progressive-web-apps#6-adding-to-home-screen

"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import { AddBoxOutlined, IosShare } from "@mui/icons-material";
import { Alert, Container, type ContainerProps } from "@mui/material";
import { styled } from "@mui/material/styles";

const DISMISSED_KEY = "installPromptDismissed";

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

// iPadOS 的 Safari 預設送出 Mac 的 user agent，只能靠觸控點數分辨
const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

const getSnapshot = () =>
  isIOS() &&
  !window.matchMedia("(display-mode: standalone)").matches &&
  localStorage.getItem(DISMISSED_KEY) === null;

const getServerSnapshot = () => false;

const dismiss = () => {
  localStorage.setItem(DISMISSED_KEY, "true");
  listeners.forEach((listener) => listener());
};

const StyledContainer = styled(Container)<ContainerProps>(({ theme }) => ({
  padding: theme.spacing(2, 2, 0),
}));

const InlineIcon = styled("span")({
  display: "inline-flex",
  verticalAlign: "text-bottom",
});

const InstallPrompt = () => {
  const tHomeInstallPrompt = useTranslations("home.installPrompt");

  const visible = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  if (!visible) return null;

  return (
    <StyledContainer component="section" disableGutters maxWidth="lg">
      <Alert onClose={dismiss} severity="info">
        {tHomeInstallPrompt.rich("ios", {
          add: () => (
            <InlineIcon>
              <AddBoxOutlined fontSize="small" />
            </InlineIcon>
          ),
          share: () => (
            <InlineIcon>
              <IosShare fontSize="small" />
            </InlineIcon>
          ),
        })}
      </Alert>
    </StyledContainer>
  );
};

export default InstallPrompt;
