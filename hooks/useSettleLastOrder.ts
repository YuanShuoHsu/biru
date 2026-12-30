import { useEffect } from "react";

import { useCartStore } from "@/providers/cart-store-provider";

import type { OrderReceiptResponse } from "@/types/orders";

import { getOrderProgress, isCashDue } from "@/utils/orders";

export const useSettleLastOrder = (order: OrderReceiptResponse | null) => {
  const { cartKey, clearCart, clearLastOrder, lastOrderId, renewCheckoutKey } =
    useCartStore((state) => state);

  useEffect(() => {
    if (!cartKey || !order || order.id !== lastOrderId) return;

    const progress = getOrderProgress(order);

    if (progress === "success" || isCashDue(order)) clearCart();
    else if (progress === "error") renewCheckoutKey();
    else return;

    clearLastOrder();
  }, [
    cartKey,
    clearCart,
    clearLastOrder,
    lastOrderId,
    order,
    renewCheckoutKey,
  ]);
};
