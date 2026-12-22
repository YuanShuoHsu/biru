import { useEffect } from "react";
import useSWR from "swr";

import { emitMenuWithAck, menuSocket } from "@/app/socket";

import { useSocketConnection } from "@/hooks/useSocketConnection";

import type { CurrentTabletResponse } from "@/types/tablets";

import { type FetchError, fetcher } from "@/utils/fetcher";
import { retryWithBackoff } from "@/utils/retry";

const CURRENT_TABLET_URL = "/api/tablets/current";
const REFRESH_INTERVAL_MS = 5 * 60_000;
const RETRY_INTERVAL_MS = 5_000;

const fetchCurrentTablet = () =>
  fetcher<CurrentTabletResponse>(CURRENT_TABLET_URL).catch(
    (error: FetchError) => {
      if (error.status === 401) return null;

      throw error;
    },
  );

export const useCurrentTablet = () => {
  const {
    data: tablet,
    error,
    mutate,
  } = useSWR<CurrentTabletResponse | null, FetchError>(
    CURRENT_TABLET_URL,
    fetchCurrentTablet,
    {
      onError: () => undefined,
      onErrorRetry: retryWithBackoff(RETRY_INTERVAL_MS),
      refreshInterval: REFRESH_INTERVAL_MS,
    },
  );

  const { isConnected } = useSocketConnection(menuSocket);

  const tabletId = tablet?.id;
  const accessToken = tablet?.socketToken;

  useEffect(() => {
    if (!isConnected || !tabletId) return;

    const handleJoined = () => void mutate();

    const handleRevoked = (revoked: { tabletId: string }) => {
      if (revoked.tabletId === tabletId) mutate(null);
    };

    emitMenuWithAck("joinTablet", { accessToken, tabletId })
      .then(handleJoined)
      .catch(handleJoined);

    menuSocket.on("tabletRevoked", handleRevoked);

    return () => {
      menuSocket.off("tabletRevoked", handleRevoked);
      menuSocket.emit("leaveTablet", { tabletId });
    };
  }, [accessToken, isConnected, mutate, tabletId]);

  const confirmTablet = () =>
    mutate(fetchCurrentTablet(), { revalidate: false });

  return { confirmTablet, error, mutate, tablet };
};
