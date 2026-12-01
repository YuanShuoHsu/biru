"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef } from "react";
import useSWR from "swr";

import { emitMenuWithAck, menuSocket } from "@/app/socket";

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

export const useSharedCart = (organizationId: string) => {
  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();

  const { data: sharedCart = null, mutate } = useSWR(
    sharedCartKey(organizationSlug),
    fetchSharedCart,
  );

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
    const delay = nextExpiry - Date.now();
    if (delay < 0 || delay === Infinity) return;

    const timeout = setTimeout(() => mutate(), delay + 1000);

    return () => clearTimeout(timeout);
  }, [mutate, nextExpiry]);

  return { mutate, sharedCart };
};
