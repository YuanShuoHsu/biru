"use client";

import { useSnackbar } from "notistack";
import { useEffect, useEffectEvent } from "react";

import { useSharedCartAction } from "@/hooks/useSharedCartAction";

import type { SharedCartResponse } from "@/types/sharedCarts";

import { getErrorMessage } from "@/utils/errors";
import type { FetchError } from "@/utils/fetcher";
import { getCheckoutHolder } from "@/utils/sharedCarts";

// 鎖定在最後一次延長後 2 分鐘失效，間隔要短到漏掉一兩次也來得及
const RENEW_INTERVAL_MS = 30 * 1000;

export const useSharedCartCheckoutLock = (
  sharedCart: SharedCartResponse | null,
  enabled: boolean,
) => {
  const { sendAction } = useSharedCartAction();

  const { enqueueSnackbar } = useSnackbar();

  const isHolder =
    enabled && !!sharedCart && !!getCheckoutHolder(sharedCart)?.isMe;

  const renew = useEffectEvent(() => sendAction("POST", "checkout"));

  const handleRenewError = useEffectEvent((error: unknown) =>
    enqueueSnackbar(getErrorMessage(error), { variant: "error" }),
  );

  const release = useEffectEvent(() => {
    if (isHolder) sendAction("DELETE", "checkout").catch(() => undefined);
  });

  useEffect(() => {
    if (!isHolder) return;

    const interval = setInterval(() => {
      renew().catch((error: FetchError) => {
        if (!error.status || error.status === 429 || error.status >= 500)
          return;

        clearInterval(interval);
        handleRenewError(error);
      });
    }, RENEW_INTERVAL_MS);

    return () => {
      clearInterval(interval);
      release();
    };
  }, [isHolder]);

  return isHolder;
};
