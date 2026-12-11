"use client";

import { useEffect, useEffectEvent } from "react";

import { useSharedCartAction } from "@/hooks/useSharedCartAction";

const RENEW_INTERVAL_MS = 60 * 1000;

export const useSharedCartCheckoutLock = (enabled: boolean) => {
  const { sendAction } = useSharedCartAction();

  const renew = useEffectEvent(() => {
    sendAction("POST", "checkout").catch(() => undefined);
  });

  const release = useEffectEvent(() => {
    sendAction("DELETE", "checkout").catch(() => undefined);
  });

  useEffect(() => {
    if (!enabled) return;

    renew();
    const interval = setInterval(() => renew(), RENEW_INTERVAL_MS);

    return () => {
      clearInterval(interval);
      release();
    };
  }, [enabled]);
};
