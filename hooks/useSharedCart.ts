"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import useSWR, { type SWRConfiguration } from "swr";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import { useSocketConnection } from "@/hooks/useSocketConnection";

import type { RouteParams } from "@/types/routeParams";
import type { SharedCartResponse } from "@/types/sharedCarts";

import { type FetchError, fetcher } from "@/utils/fetcher";

export const sharedCartKey = (organizationSlug: string) =>
  `/api/organizations/${organizationSlug}/shared-carts/current`;

const fetchSharedCart = (url: string) =>
  fetcher<SharedCartResponse>(url).catch((error: FetchError) => {
    if (error.status === 404) return null;

    throw error;
  });

// 裝置時鐘比伺服器快時，裝置看來已過期的鎖或請求在伺服器仍有效，要持續重抓到它消失
const EXPIRY_RETRY_MS = 5000;

const POLL_INTERVAL_MS = 15_000;

export const useSharedCartData = (
  config?: SWRConfiguration<SharedCartResponse | null, FetchError>,
) => {
  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();

  return useSWR(sharedCartKey(organizationSlug), fetchSharedCart, config);
};

export const joinedSharedCartOf = (sharedCart?: SharedCartResponse | null) =>
  sharedCart?.me.status === "active" ? sharedCart : null;

const endedByMe = new Set<string>();

const requestKeyOf = ({ me, outgoingRequest }: SharedCartResponse) =>
  me.status === "pending" ? me.id : `${me.id}:${outgoingRequest?.requestedAt}`;

// 伺服器在回應之前就會推播，要在送出前標記，才分得出是自己離開還是被移出
export const endSharedCartByMe = async <T>(
  sharedCart: SharedCartResponse,
  path: "me" | "request",
  send: () => Promise<T>,
) => {
  const key = path === "me" ? sharedCart.me.id : requestKeyOf(sharedCart);
  endedByMe.add(key);

  try {
    return await send();
  } catch (error) {
    endedByMe.delete(key);

    throw error;
  }
};

export type SharedCartNotice = "removed" | "requestEnded";

const noticeOfChange = (
  before: SharedCartResponse,
  after: SharedCartResponse | null,
): SharedCartNotice | null => {
  if (joinedSharedCartOf(before)) {
    if (!joinedSharedCartOf(after))
      return endedByMe.has(before.me.id) ? null : "removed";
    if (
      after?.me.id !== before.me.id ||
      !before.outgoingRequest ||
      after.outgoingRequest
    )
      return null;
  } else if (after) return null;

  return endedByMe.has(requestKeyOf(before)) ? null : "requestEnded";
};

const useSharedCartNotice = (data: SharedCartResponse | null | undefined) => {
  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();

  const [tracked, setTracked] = useState<{
    data: typeof data;
    notice: SharedCartNotice | null;
    organizationSlug: string;
  }>({ data, notice: null, organizationSlug });

  if (tracked.organizationSlug !== organizationSlug)
    setTracked({ data, notice: null, organizationSlug });
  else if (tracked.data !== data && data !== undefined) {
    const isSameParticipant =
      tracked.data?.me.id === data?.me.id &&
      tracked.data?.me.status === data?.me.status;

    setTracked({
      data,
      notice:
        (tracked.data && noticeOfChange(tracked.data, data)) ||
        (isSameParticipant && !data?.outgoingRequest ? tracked.notice : null),
      organizationSlug,
    });
  }

  const dismissNotice = useCallback(
    () => setTracked((current) => ({ ...current, notice: null })),
    [],
  );

  return { dismissNotice, notice: tracked.notice };
};

export const useSharedCart = (organizationId: string) => {
  const { isConnected } = useSocketConnection(menuSocket);

  const [isPolling, setIsPolling] = useState(false);
  const { data, mutate } = useSharedCartData({
    refreshInterval: isPolling ? POLL_INTERVAL_MS : 0,
  });
  const sharedCart = data ?? null;

  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  const shouldPoll = !!sharedCart && !isConnected;
  if (isPolling !== shouldPoll) setIsPolling(shouldPoll);

  const { dismissNotice, notice } = useSharedCartNotice(data);

  const socketTokenRef = useRef(sharedCart?.socketToken);

  useEffect(() => {
    socketTokenRef.current = sharedCart?.socketToken;
  }, [sharedCart?.socketToken]);

  const membership = sharedCart
    ? `${sharedCart.me.id}:${sharedCart.outgoingRequest?.requestedAt ?? ""}`
    : null;

  useEffect(() => {
    const accessToken = socketTokenRef.current;
    if (!isConnected || !membership || !accessToken) return;

    const handleUpdated = () => void mutate();

    const stopJoining = joinMenuRoom(
      "joinSharedCart",
      { accessToken, organizationId },
      { onError: handleUpdated, onJoined: handleUpdated },
    );

    menuSocket.on("menuUpdated", handleUpdated);
    menuSocket.on("sharedCartUpdated", handleUpdated);

    return () => {
      stopJoining();
      menuSocket.off("menuUpdated", handleUpdated);
      menuSocket.off("sharedCartUpdated", handleUpdated);
      menuSocket.emit("leaveSharedCart", { organizationId });
    };
  }, [isConnected, membership, mutate, organizationId]);

  const nextExpiry = Math.min(
    ...[
      sharedCart?.expiresAt,
      sharedCart?.checkout?.lockedUntil,
      sharedCart?.outgoingRequest?.expiresAt,
      ...(sharedCart?.requests.map(({ expiresAt }) => expiresAt) ?? []),
    ].map((value) => (value ? new Date(value).getTime() : Infinity)),
  );

  useEffect(() => {
    if (nextExpiry === Infinity) return;

    let timeout: ReturnType<typeof setTimeout>;
    let active = true;
    const refetchAfter = (delay: number) => {
      timeout = setTimeout(() => {
        mutate().then(
          () => active && refetchAfter(EXPIRY_RETRY_MS),
          () => undefined,
        );
      }, delay);
    };
    const untilExpiry = nextExpiry - Date.now();
    refetchAfter(untilExpiry > 0 ? untilExpiry + 1000 : EXPIRY_RETRY_MS);

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [mutate, nextExpiry]);

  return { dismissNotice, mutate, notice, sharedCart };
};
