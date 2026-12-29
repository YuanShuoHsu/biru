import type { CartItem } from "@/stores/cart-store";

import type { OrderItemResponse, OrderReceiptResponse } from "@/types/orders";

type ModifierSnapshot = NonNullable<OrderItemResponse["modifiers"]>[number];

const groupModifiers = (
  modifiers: ModifierSnapshot[] | null | undefined,
): Record<string, string[]> => {
  const groups: Record<string, string[]> = {};

  for (const { modifierGroupId, modifierId } of modifiers || []) {
    (groups[modifierGroupId] ||= []).push(modifierId);
  }

  return groups;
};

export const getCartItems = (items: OrderItemResponse[]): CartItem[] =>
  items.map(
    ({
      addOns,
      menuItemId,
      modifiers,
      orderQuantity,
      servingTemperatureLevel,
      sweetnessLevel,
    }) => ({
      addOns: (addOns || []).map((addOn) => ({
        ...(addOn.comboGroupId && { comboGroupId: addOn.comboGroupId }),
        menuItemId: addOn.menuItemId,
        modifiers: groupModifiers(addOn.modifiers),
        servingTemperatureLevel: addOn.servingTemperatureLevel || null,
        sweetnessLevel: addOn.sweetnessLevel || null,
      })),
      menuItemId,
      modifiers: groupModifiers(modifiers),
      quantity: orderQuantity,
      servingTemperatureLevel: servingTemperatureLevel || null,
      sweetnessLevel: sweetnessLevel || null,
    }),
  );

const SUCCESS_ORDER_STATUSES: OrderReceiptResponse["orderStatus"][] = [
  "OrderDelivered",
  "OrderPickupAvailable",
  "OrderProcessing",
];

export type OrderProgress = "cancelling" | "error" | "pending" | "success";

export const getOrderProgress = ({
  cancellationPending,
  orderStatus,
}: OrderReceiptResponse): OrderProgress => {
  if (cancellationPending) return "cancelling";
  if (SUCCESS_ORDER_STATUSES.includes(orderStatus)) return "success";

  return orderStatus === "OrderPaymentDue" ? "pending" : "error";
};

export const isCashDue = ({
  orderStatus,
  paymentMethod,
}: OrderReceiptResponse) =>
  paymentMethod === "Cash" && orderStatus === "OrderPaymentDue";

export const isOnlinePaymentDue = ({
  orderStatus,
  paymentMethod,
}: OrderReceiptResponse) =>
  paymentMethod !== "Cash" && orderStatus === "OrderPaymentDue";
