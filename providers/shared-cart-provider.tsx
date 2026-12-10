"use client";

import { type ReactNode, createContext, useContext } from "react";

import { useSharedCart } from "@/hooks/useSharedCart";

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
  const value = useSharedCart(organizationId);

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
