"use client";

import { type ReactNode, createContext, useContext, useMemo } from "react";

import { joinedSharedCartOf, useSharedCart } from "@/hooks/useSharedCart";
import { useSharedCartCarryOver } from "@/hooks/useSharedCartCarryOver";

type SharedCartContextValue = ReturnType<typeof useSharedCart>;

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
  const { mutate, sharedCart } = useSharedCart(organizationId);
  useSharedCartCarryOver(sharedCart);
  const value = useMemo(() => ({ mutate, sharedCart }), [mutate, sharedCart]);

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

export const useJoinedSharedCart = () =>
  joinedSharedCartOf(useSharedCartContext().sharedCart);
