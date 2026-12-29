import { useState } from "react";

import { retryWhileBusy } from "@/utils/busyRetry";

const SUBMISSION_LIMIT_MS = 60_000;

export type BusyRetry = <T>(
  send: (signal: AbortSignal) => Promise<T>,
  unconfirmedDelaysMs?: number[],
) => Promise<T>;

export const useBusyRetry = () => {
  const [busyDeadline, setBusyDeadline] = useState<number | null>(null);

  // 同一次送出的每個步驟共用一個期限，畫面上的倒數才是真正的上限
  const startBusyRetry = (): BusyRetry => {
    const deadline = Date.now() + SUBMISSION_LIMIT_MS;
    setBusyDeadline(null);

    return (send, unconfirmedDelaysMs) =>
      retryWhileBusy(send, {
        deadline,
        onBusy: () => setBusyDeadline(deadline),
        unconfirmedDelaysMs,
      });
  };

  return { busyDeadline, startBusyRetry };
};
