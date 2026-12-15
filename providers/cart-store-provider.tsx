"use client";

import { useParams } from "next/navigation";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useStore } from "zustand";

import { type CartStore, createCartStore } from "@/stores/cart-store";

import type { RouteParams } from "@/types/routeParams";

type CartStoreApi = ReturnType<typeof createCartStore>;

const CartStoreContext = createContext<CartStoreApi | undefined>(undefined);

interface CartStoreProviderProps {
  children: ReactNode;
}

const useRehydrateCart = (store: CartStoreApi) => {
  const { mode, organizationSlug } = useParams<RouteParams>();

  return useCallback(async () => {
    await store.persist.rehydrate();
    store.getState().setCartKey(mode || null, organizationSlug || null);
  }, [mode, organizationSlug, store]);
};

export const CartStoreProvider = ({ children }: CartStoreProviderProps) => {
  const [store] = useState(() => createCartStore());

  const { mode, organizationSlug } = useParams<RouteParams>();

  useEffect(() => {
    store.getState().setCartKey(mode || null, organizationSlug || null);
  }, [mode, organizationSlug, store]);

  const rehydrate = useRehydrateCart(store);

  useEffect(() => {
    const handleStorage = ({ key }: StorageEvent) => {
      if (key === store.persist.getOptions().name) void rehydrate();
    };

    window.addEventListener("storage", handleStorage);

    return () => window.removeEventListener("storage", handleStorage);
  }, [rehydrate, store]);

  return (
    <CartStoreContext.Provider value={store}>
      {children}
    </CartStoreContext.Provider>
  );
};

export const useCartStore = <T,>(selector: (store: CartStore) => T): T => {
  const cartStoreContext = useContext(CartStoreContext);

  if (!cartStoreContext)
    throw new Error(`useCartStore must be used within CartStoreProvider`);

  return useStore(cartStoreContext, selector);
};

export const useCartStoreRehydrate = () => {
  const cartStoreContext = useContext(CartStoreContext);

  if (!cartStoreContext)
    throw new Error(
      `useCartStoreRehydrate must be used within CartStoreProvider`,
    );

  return useRehydrateCart(cartStoreContext);
};
