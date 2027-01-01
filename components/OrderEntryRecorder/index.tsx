"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { usePathname } from "@/i18n/navigation";

import { useCartStore } from "@/providers/cart-store-provider";

const OrderEntryRecorder = () => {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  const setOrderEntry = useCartStore((state) => state.setOrderEntry);

  useEffect(() => {
    setOrderEntry(search ? `${pathname}?${search}` : pathname);
  }, [pathname, search, setOrderEntry]);

  return null;
};

export default OrderEntryRecorder;
