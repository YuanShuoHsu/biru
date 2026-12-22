import type { SWRConfiguration } from "swr";

const MAX_RETRY_DELAY_MS = 60_000;

export const retryWithBackoff =
  (intervalMs: number): NonNullable<SWRConfiguration["onErrorRetry"]> =>
  (_error, _key, _config, revalidate, options) => {
    setTimeout(
      revalidate,
      Math.min(intervalMs * 2 ** options.retryCount, MAX_RETRY_DELAY_MS),
      options,
    );
  };
