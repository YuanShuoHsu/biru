import { useEffect } from "react";
import useSWR from "swr";

import { emitMenuWithAck, menuSocket } from "@/app/socket";

import { useSocketConnection } from "@/hooks/useSocketConnection";

import type { CurrentTabletResponse } from "@/types/tablets";

import { type FetchError, fetcher } from "@/utils/fetcher";

const REFRESH_INTERVAL_MS = 5 * 60_000;

const fetchCurrentTablet = (url: string) =>
  fetcher<CurrentTabletResponse>(url).catch((error: FetchError) => {
    if (error.status === 401) return null;

    throw error;
  });

export const useCurrentTablet = () => {
  const {
    data: tablet,
    error,
    mutate,
  } = useSWR<CurrentTabletResponse | null, FetchError>(
    "/api/tablets/current",
    fetchCurrentTablet,
    { onError: () => undefined, refreshInterval: REFRESH_INTERVAL_MS },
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

  return { error, mutate, tablet };
};
