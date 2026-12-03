// https://nextjs.org/docs/app/guides/progressive-web-apps#6-adding-to-home-screen

"use client";

import { useTranslations } from "next-intl";
import { closeSnackbar, enqueueSnackbar } from "notistack";
import { useEffect } from "react";

import { AddBoxOutlined, Close, IosShare } from "@mui/icons-material";
import { IconButton } from "@mui/material";
import { styled } from "@mui/material/styles";

const DISMISSED_KEY = "installPromptDismissed";

// iPadOS 的 Safari 預設送出 Mac 的 user agent，只能靠觸控點數分辨
const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

const shouldPrompt = () =>
  isIOS() &&
  !window.matchMedia("(display-mode: standalone)").matches &&
  localStorage.getItem(DISMISSED_KEY) === null;

// notistack 的訊息容器是 flex，包一層讓文字與圖示照行內排版換行
const Message = styled("span")({
  display: "block",
});

const InlineIcon = styled("span")({
  display: "inline-flex",
  verticalAlign: "text-bottom",
});

const InstallPrompt = () => {
  const tHomeInstallPrompt = useTranslations("home.installPrompt");

  // 浮在畫面上的 snackbar 不佔版面，hydration 後才顯示也不會推動首頁內容
  useEffect(() => {
    if (!shouldPrompt()) return;

    const snackbarId = enqueueSnackbar(
      <Message>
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
      </Message>,
      {
        // 只有使用者按關閉才記住，離開首頁時收起的不算
        action: (id) => (
          <IconButton
            aria-label="close"
            color="inherit"
            onClick={() => {
              localStorage.setItem(DISMISSED_KEY, "true");
              closeSnackbar(id);
            }}
            size="small"
          >
            <Close fontSize="small" />
          </IconButton>
        ),
        // iPhone Safari 的分享按鈕在畫面底部，也避開右上角會自動消失的通知
        anchorOrigin: { vertical: "bottom", horizontal: "center" },
        persist: true,
        variant: "info",
      },
    );

    return () => closeSnackbar(snackbarId);
  }, [tHomeInstallPrompt]);

  return null;
};

export default InstallPrompt;
