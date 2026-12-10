"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef } from "react";
import useSWR, { type SWRConfiguration } from "swr";

import { emitMenuWithAck, menuSocket } from "@/app/socket";

import { SHARED_CART_ENTRY_ENABLED } from "@/constants/sharedCarts";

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

export const useSharedCartData = (
  config?: SWRConfiguration<SharedCartResponse | null, FetchError>,
) => {
  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();

  return useSWR(
    SHARED_CART_ENTRY_ENABLED ? sharedCartKey(organizationSlug) : null,
    fetchSharedCart,
    config,
  );
};

export const joinedSharedCartOf = (sharedCart?: SharedCartResponse | null) =>
  sharedCart?.me.status === "active" ? sharedCart : null;

export const useSharedCart = (organizationId: string) => {
  const { data: sharedCart = null, mutate } = useSharedCartData();

  const socketTokenRef = useRef(sharedCart?.socketToken);

  useEffect(() => {
    socketTokenRef.current = sharedCart?.socketToken;
  }, [sharedCart?.socketToken]);

  const { isConnected } = useSocketConnection(menuSocket);

  const membership = sharedCart
    ? `${sharedCart.me.id}:${sharedCart.outgoingRequest?.requestedAt ?? ""}`
    : null;

  useEffect(() => {
    const accessToken = socketTokenRef.current;
    if (!isConnected || !membership || !accessToken) return;

    const handleUpdated = () => void mutate();

    emitMenuWithAck("joinSharedCart", { accessToken, organizationId })
      .then(handleUpdated)
      .catch(handleUpdated);

    menuSocket.on("sharedCartUpdated", handleUpdated);

    return () => {
      menuSocket.off("sharedCartUpdated", handleUpdated);
      menuSocket.emit("leaveSharedCart", { organizationId });
    };
  }, [isConnected, membership, mutate, organizationId]);

  const nextExpiry = Math.min(
    ...[
      sharedCart?.expiresAt,
      sharedCart?.checkout?.lockedUntil,
      sharedCart?.outgoingRequest?.expiresAt,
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

  return { mutate, sharedCart };
};
