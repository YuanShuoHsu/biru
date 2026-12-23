"use client";

import { createContext, useContext, useEffect } from "react";

import type { CurrentTabletResponse } from "@/types/tablets";

interface TabletContextValue {
  restart: () => void;
  setIsPaying: (isPaying: boolean) => void;
  tablet: CurrentTabletResponse;
}

const TabletContext = createContext<TabletContextValue | null>(null);

export const TabletProvider = TabletContext.Provider;

export const useTablet = () => useContext(TabletContext);

export const useTabletPaying = (isPaying: boolean) => {
  const setIsPaying = useTablet()?.setIsPaying;

  useEffect(() => {
    if (!isPaying || !setIsPaying) return;

    setIsPaying(true);

    return () => setIsPaying(false);
  }, [isPaying, setIsPaying]);
};
