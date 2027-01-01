import { createJSONStorage, persist } from "zustand/middleware";
import { createStore } from "zustand/vanilla";

import type { ServingTemperatureLevel, SweetnessLevel } from "@/types/menus";
import type { OrderMode } from "@/types/orderMode";
import type { Organization } from "@/types/organizations";

import { getItemKey } from "@/utils/menus";

export interface CartAddOn {
  comboGroupId?: string | null;
  menuItemId: string;
  modifiers: Record<string, string[]>;
  servingTemperatureLevel: ServingTemperatureLevel | null;
  sweetnessLevel: SweetnessLevel | null;
}

export interface CartItem {
  menuItemId: string;
  quantity: number;
  modifiers: Record<string, string[]>;
  addOns: CartAddOn[];
  servingTemperatureLevel: ServingTemperatureLevel | null;
  sweetnessLevel: SweetnessLevel | null;
}

type CartItemsMap = Record<string, CartItem>;

export const getCartKey = (mode: OrderMode, slug: Organization["slug"]) =>
  `${slug}:${mode}`;

interface CartState {
  carts: Record<string, CartItemsMap>;
  cartKey: string | null;
  cartItemsMap: CartItemsMap;
  cartItemsList: CartItem[];
  cartTotalQuantity: number;
  hasInvalidItems: boolean;
  isCartEmpty: boolean;
  checkoutKey: string | null;
  checkoutKeys: Record<string, string>;
  lastOrderId: string | null;
  lastOrderPath: string | null;
  orderEntry: { openedAt: number; path: string } | null;
  prepaidQuantities: Record<string, number>;
  sharedCartQuantity: number | null;
}

interface CartActions {
  addCartItem: (item: CartItem) => void;
  clearCart: () => void;
  clearPlacedCart: (orderKey: string | null) => void;
  deleteCartItem: (item: CartItem) => void;
  getCartItemTotalQuantity: (
    menuItemId: string,
    excludedItem: CartItem | null,
  ) => number;
  renewCheckoutKey: () => void;
  replaceCart: (
    mode: OrderMode,
    slug: Organization["slug"],
    items: CartItem[],
  ) => void;
  setCartKey: (
    mode: OrderMode | null,
    slug: Organization["slug"] | null,
  ) => void;
  clearLastOrder: () => void;
  setHasInvalidItems: (hasInvalidItems: boolean) => void;
  setOrderEntry: (path: string) => void;
  setPlacedOrder: (
    orderId: string,
    orderPath: string,
    orderKey: string | null,
  ) => void;
  setPrepaidQuantity: (item: CartItem, quantity: number) => void;
  setSharedCartQuantity: (sharedCartQuantity: number | null) => void;
  updateCartItem: (oldItem: CartItem, newItem: CartItem) => void;
}

export type CartStore = CartState & CartActions;

const deriveCartState = (cartItemsMap: CartItemsMap) => {
  const cartItemsList = Object.values(cartItemsMap);

  const cartTotalQuantity = cartItemsList.reduce(
    (sum, { quantity }) => sum + quantity,
    0,
  );

  return {
    cartItemsMap,
    cartItemsList,
    cartTotalQuantity,
    isCartEmpty: cartTotalQuantity === 0,
  };
};

const defaultInitState: CartState = {
  carts: {},
  cartKey: null,
  ...deriveCartState({}),
  hasInvalidItems: false,
  checkoutKey: null,
  checkoutKeys: {},
  lastOrderId: null,
  lastOrderPath: null,
  orderEntry: null,
  prepaidQuantities: {},
  sharedCartQuantity: null,
};

export const createCartStore = (initState: CartState = defaultInitState) => {
  return createStore<CartStore>()(
    persist(
      (set, get) => {
        const nextCheckoutKey = () => {
          const { cartKey, checkoutKeys } = get();
          if (!cartKey) return {};

          const checkoutKey = crypto.randomUUID();

          return {
            checkoutKey,
            checkoutKeys: { ...checkoutKeys, [cartKey]: checkoutKey },
          };
        };

        const setActiveCart = (cartItemsMap: CartItemsMap) => {
          const { cartKey, carts } = get();
          if (!cartKey) return;

          set({
            carts: { ...carts, [cartKey]: cartItemsMap },
            ...nextCheckoutKey(),
            ...deriveCartState(cartItemsMap),
          });
        };

        return {
          ...initState,
          addCartItem: (item) => {
            const { cartItemsMap } = get();
            const itemKey = getItemKey(item);
            const existing = cartItemsMap[itemKey];

            if (existing) {
              setActiveCart({
                ...cartItemsMap,
                [itemKey]: {
                  ...existing,
                  quantity: existing.quantity + item.quantity,
                },
              });
            } else {
              setActiveCart({ [itemKey]: item, ...cartItemsMap });
            }
          },
          clearCart: () => {
            set({ prepaidQuantities: {} });
            setActiveCart({});
          },
          clearPlacedCart: (orderKey) => {
            if (get().checkoutKey === orderKey) get().clearCart();
          },
          deleteCartItem: (item) => {
            const newMap = { ...get().cartItemsMap };
            delete newMap[getItemKey(item)];
            setActiveCart(newMap);
          },
          getCartItemTotalQuantity: (menuItemId, excludedItem) => {
            const excludedKey = excludedItem && getItemKey(excludedItem);

            return Object.entries(get().cartItemsMap).reduce(
              (sum, [key, { addOns, menuItemId: id, quantity }]) => {
                if (key === excludedKey) return sum;

                const usage =
                  (id === menuItemId ? 1 : 0) +
                  addOns.filter((addOn) => addOn.menuItemId === menuItemId)
                    .length;

                return sum + usage * quantity;
              },
              0,
            );
          },
          renewCheckoutKey: () => set(nextCheckoutKey()),
          replaceCart: (mode, slug, items) => {
            const key = getCartKey(mode, slug);
            const cartItemsMap: CartItemsMap = {};

            for (const item of items) {
              const itemKey = getItemKey(item);
              const existing = cartItemsMap[itemKey];

              cartItemsMap[itemKey] = existing
                ? { ...existing, quantity: existing.quantity + item.quantity }
                : item;
            }

            set(({ cartKey, carts, checkoutKeys }) => {
              const checkoutKey = crypto.randomUUID();

              return {
                carts: { ...carts, [key]: cartItemsMap },
                checkoutKeys: { ...checkoutKeys, [key]: checkoutKey },
                ...(cartKey === key && {
                  checkoutKey,
                  ...deriveCartState(cartItemsMap),
                }),
              };
            });
          },
          setCartKey: (mode, slug) => {
            const key = slug && mode && getCartKey(mode, slug);

            set(({ cartKey, carts, checkoutKeys, prepaidQuantities }) => ({
              cartKey: key,
              prepaidQuantities: cartKey === key ? prepaidQuantities : {},
              checkoutKey: (key && checkoutKeys[key]) || null,
              ...deriveCartState((key && carts[key]) || {}),
            }));
          },
          clearLastOrder: () => set({ lastOrderId: null, lastOrderPath: null }),
          setHasInvalidItems: (hasInvalidItems) => set({ hasInvalidItems }),
          setOrderEntry: (path) =>
            set({ orderEntry: { openedAt: Date.now(), path } }),
          // 完成頁會清空 lastOrderId 對應的購物車，送單後改過的購物車要留著
          setPlacedOrder: (orderId, orderPath, orderKey) =>
            set(({ checkoutKeys }) =>
              Object.values(checkoutKeys).some((key) => key === orderKey)
                ? { lastOrderId: orderId, lastOrderPath: orderPath }
                : {},
            ),
          setPrepaidQuantity: (item, quantity) =>
            set(({ prepaidQuantities }) => ({
              ...nextCheckoutKey(),
              prepaidQuantities: {
                ...prepaidQuantities,
                [getItemKey(item)]: quantity,
              },
            })),
          setSharedCartQuantity: (sharedCartQuantity) =>
            set({ sharedCartQuantity }),
          updateCartItem: (oldItem, newItem) => {
            const { cartItemsMap } = get();
            const oldKey = getItemKey(oldItem);
            const newKey = getItemKey(newItem);

            if (oldKey === newKey) {
              setActiveCart({ ...cartItemsMap, [oldKey]: newItem });
              return;
            }

            const existing = cartItemsMap[newKey];

            setActiveCart(
              Object.fromEntries(
                Object.entries(cartItemsMap).flatMap(([key, item]) => {
                  if (key === oldKey)
                    return existing ? [] : [[newKey, newItem]];
                  if (key === newKey)
                    return [
                      [
                        newKey,
                        { ...item, quantity: item.quantity + newItem.quantity },
                      ],
                    ];
                  return [[key, item]];
                }),
              ),
            );
          },
        };
      },
      {
        name: "biru-cart",
        storage: createJSONStorage(() => localStorage),
        partialize: ({
          carts,
          checkoutKeys,
          lastOrderId,
          lastOrderPath,
          orderEntry,
        }) => ({
          carts,
          checkoutKeys,
          lastOrderId,
          lastOrderPath,
          orderEntry,
        }),
        version: 9,
        migrate: () => ({ carts: {} }),
      },
    ),
  );
};
