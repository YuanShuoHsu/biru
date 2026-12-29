// https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API

"use client";

import { type RefObject, useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  document.addEventListener("fullscreenchange", onChange);

  return () => document.removeEventListener("fullscreenchange", onChange);
};

export const useFullscreen = (ref: RefObject<HTMLElement | null>) => {
  const isFullscreen = useSyncExternalStore(
    subscribe,
    () => !!document.fullscreenElement,
    () => false,
  );
  const isSupported = useSyncExternalStore(
    subscribe,
    () => !!document.fullscreenEnabled,
    () => false,
  );

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await ref.current?.requestFullscreen().catch(() => {});
  };

  return { isFullscreen, isSupported, toggleFullscreen };
};
