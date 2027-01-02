"use client";

// https://bugs.webkit.org/show_bug.cgi?id=297779

import { useEffect } from "react";

import { isIOS } from "@/utils/device";

const SETTLE_MS = 350;

const isTyping = () =>
  !!document.activeElement?.matches(
    "input:not([type='checkbox'], [type='radio']), select, textarea",
  );

const isDisplaced = ({ offsetTop, scale }: VisualViewport) =>
  Math.abs(scale - 1) < 0.01 && offsetTop >= 1;

// iOS 收起鍵盤後可能沒有把可視範圍歸位，sticky 與 fixed 的元件會停在畫面中間，捲動頁面才會重新計算
export const useRestoreViewport = () => {
  useEffect(() => {
    const { visualViewport } = window;
    if (!visualViewport || !isIOS()) return;

    let timer: ReturnType<typeof setTimeout>;
    let hasNudged = false;

    const restore = () => {
      if (!isDisplaced(visualViewport)) {
        hasNudged = false;
        return;
      }
      if (hasNudged || isTyping()) return;

      hasNudged = true;
      const top = window.scrollY > 0 ? -1 : 1;
      window.scrollBy({ behavior: "instant", top });
      requestAnimationFrame(() =>
        window.scrollBy({ behavior: "instant", top: -top }),
      );
    };

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(restore, SETTLE_MS);
    };

    const controller = new AbortController();
    const { signal } = controller;
    document.addEventListener(
      "focusout",
      () => {
        hasNudged = false;
        schedule();
      },
      { signal },
    );
    window.addEventListener("scroll", schedule, { passive: true, signal });
    visualViewport.addEventListener("resize", schedule, { signal });
    visualViewport.addEventListener("scroll", schedule, { signal });

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);
};
