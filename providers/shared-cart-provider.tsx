"use client";

import { useParams } from "next/navigation";
import { type ReactNode, createContext, useContext, useMemo } from "react";

import { useSharedCart } from "@/hooks/useSharedCart";
import { useSharedCartCarryOver } from "@/hooks/useSharedCartCarryOver";

import type { RouteParams } from "@/types/routeParams";

import { getSharedCartInMode } from "@/utils/sharedCarts";

type SharedCartContextValue = ReturnType<typeof useSharedCart> & {
  carryOverFailed: boolean;
};

const SharedCartContext = createContext<SharedCartContextValue | undefined>(
  undefined,
);

interface SharedCartProviderProps {
  children: ReactNode;
  organizationId: string;
}

export const SharedCartProvider = ({
  children,
  organizationId,
}: SharedCartProviderProps) => {
  const { dismissNotice, mutate, notice, sharedCart } =
    useSharedCart(organizationId);
  const carryOverFailed = useSharedCartCarryOver(sharedCart);
  const value = useMemo(
    () => ({ carryOverFailed, dismissNotice, mutate, notice, sharedCart }),
    [carryOverFailed, dismissNotice, mutate, notice, sharedCart],
  );

  return (
    <SharedCartContext.Provider value={value}>
      {children}
    </SharedCartContext.Provider>
  );
};

export const useSharedCartContext = () => {
  const sharedCartContext = useContext(SharedCartContext);

  if (!sharedCartContext)
    throw new Error(
      `useSharedCartContext must be used within SharedCartProvider`,
    );

  return sharedCartContext;
};

export const useJoinedSharedCart = () => {
  const { mode } = useParams<RouteParams<"mode">>();

  return getSharedCartInMode(useSharedCartContext().sharedCart, mode);
};
