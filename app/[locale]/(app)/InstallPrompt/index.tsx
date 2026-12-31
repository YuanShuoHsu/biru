// https://nextjs.org/docs/app/guides/progressive-web-apps#6-adding-to-home-screen

"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import HintCard, { HintInlineIcon } from "@/components/HintCard";
import { AddToPhone } from "@/components/HintCard/icons";
import HintSnackbar from "@/components/HintSnackbar";

import { IosShare } from "@mui/icons-material";
import { useScrollTrigger } from "@mui/material";

import { isIOS, isStandalone } from "@/utils/device";

const SHOW_AFTER_SCROLL_PX = 600;
const DISMISSED_KEY = "installPromptDismissed";

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

const isDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED_KEY) !== null;
  } catch {
    return true;
  }
};

const getSnapshot = () => isIOS() && !isStandalone() && !isDismissed();

const getServerSnapshot = () => false;

const dismiss = () => {
  try {
    localStorage.setItem(DISMISSED_KEY, "true");
  } catch {}
  listeners.forEach((listener) => listener());
};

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

  return (
    <HintSnackbar
      open={visible && hasScrolled}
    >
      <HintCard
        icon={<AddToPhone />}
        onClose={dismiss}
        title={tHomeInstallPrompt("title")}
      >
        {tHomeInstallPrompt.rich("description", {
          share: () => (
            <HintInlineIcon>
              <IosShare fontSize="small" />
            </HintInlineIcon>
          ),
        })}
      </HintCard>
    </HintSnackbar>
  );
};

export default InstallPrompt;
