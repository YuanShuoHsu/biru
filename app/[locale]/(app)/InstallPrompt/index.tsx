// https://nextjs.org/docs/app/guides/progressive-web-apps#6-adding-to-home-screen

"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import { useDismissed } from "@/hooks/useDismissed";

import { AddBoxOutlined, IosShare } from "@mui/icons-material";
import { Alert, type AlertProps, Snackbar } from "@mui/material";
import { styled } from "@mui/material/styles";

const DISMISSED_KEY = "installPromptDismissed";

const subscribe = () => () => {};

// iPadOS 的 Safari 預設送出 Mac 的 user agent，只能靠觸控點數分辨
const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

const getSnapshot = () =>
  isIOS() && !window.matchMedia("(display-mode: standalone)").matches;

const getServerSnapshot = () => false;

const StyledAlert = styled(Alert)<AlertProps>({
  width: "100%",
});

const InlineIcon = styled("span")({
  display: "inline-flex",
  verticalAlign: "text-bottom",
});

const InstallPrompt = () => {
  const tHomeInstallPrompt = useTranslations("home.installPrompt");

  const installable = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const { dismissed, dismiss } = useDismissed(DISMISSED_KEY);

  // https://mui.com/material-ui/react-snackbar/#use-with-alerts
  return (
    <Snackbar
      anchorOrigin={{ vertical: "top", horizontal: "right" }}
      open={installable && !dismissed}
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
