import type { FetchError } from "@/utils/fetcher";

const ATTEMPT_TIMEOUT_MS = 20_000;
const BUSY_RETRY_BASE_MS = 2_000;
const BUSY_RETRY_MAX_MS = 8_000;

export const isUnconfirmed = ({ status }: FetchError) =>
  !status || status >= 500;

export const isServerBusy = ({ info, name }: FetchError) =>
  info?.code === "serverBusy" || name === "TimeoutError";

interface BusyRetryOptions {
  deadline: number;
  onBusy: () => void;
  unconfirmedDelaysMs?: number[];
}

export const retryWhileBusy = async <T>(
  send: (signal: AbortSignal) => Promise<T>,
  { deadline, onBusy, unconfirmedDelaysMs = [] }: BusyRetryOptions,
): Promise<T> => {
  const delays = [...unconfirmedDelaysMs];
  let busyCount = 0;
  let unconfirmedError: unknown;

  for (;;) {
    try {
      return await send(
        AbortSignal.timeout(
          Math.max(0, Math.min(ATTEMPT_TIMEOUT_MS, deadline - Date.now())),
        ),
      );
    } catch (error) {
      const fetchError = error as FetchError;
      if (!isUnconfirmed(fetchError))
        throw (fetchError.status === 429 && unconfirmedError) || error;

      unconfirmedError = error;

      const isBusy = isServerBusy(fetchError);
      // 錯開每位客人重送的時間，才不會同時再擠進來
      const delay = isBusy
        ? Math.min(BUSY_RETRY_BASE_MS * 2 ** busyCount++, BUSY_RETRY_MAX_MS) *
          (0.5 + Math.random() / 2)
        : delays.shift();
      if (delay === undefined || Date.now() + delay >= deadline) throw error;

      if (isBusy) onBusy();
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
};
