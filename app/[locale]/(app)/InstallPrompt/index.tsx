// https://nextjs.org/docs/app/guides/progressive-web-apps#6-adding-to-home-screen

"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import { AddBoxOutlined, IosShare } from "@mui/icons-material";
import {
  Alert,
  type AlertProps,
  Snackbar,
  useScrollTrigger,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const SHOW_AFTER_SCROLL_PX = 600;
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

const isDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED_KEY) !== null;
  } catch {
    return true;
  }
};

const getSnapshot = () =>
  isIOS() &&
  !window.matchMedia("(display-mode: standalone)").matches &&
  !isDismissed();

const getServerSnapshot = () => false;

const dismiss = () => {
  try {
    localStorage.setItem(DISMISSED_KEY, "true");
  } catch {}
  listeners.forEach((listener) => listener());
};

const StyledAlert = styled(Alert)<AlertProps>({
  width: "100%",
});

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

  // https://mui.com/material-ui/react-app-bar/#usescrolltrigger-options-trigger
  const hasScrolled = useScrollTrigger({
    disableHysteresis: true,
    threshold: SHOW_AFTER_SCROLL_PX,
  });

  // https://mui.com/material-ui/react-snackbar/#use-with-alerts
  return (
    <Snackbar
      anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      open={visible && hasScrolled}
    >
      <StyledAlert onClose={dismiss} severity="info" variant="filled">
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
      </StyledAlert>
    </Snackbar>
  );
};

export default InstallPrompt;
