import { ORDER_MODE } from "@/constants/orderMode";

import { useCartStore } from "@/providers/cart-store-provider";

import {
  type CartStore,
  getCartKey,
  getCartQuantity,
} from "@/stores/cart-store";

import type { OrderMode } from "@/types/orderMode";

const ORDER_ENTRY_TTL = 2 * 60 * 60 * 1000;

const PICKUP_PATHNAME = `/order/${ORDER_MODE.Pickup}`;

const getEntryPath = ({ orderEntry }: CartStore) =>
  orderEntry && Date.now() - orderEntry.openedAt < ORDER_ENTRY_TTL
    ? orderEntry.path
    : PICKUP_PATHNAME;

// 點「點餐」會回到的那個購物車，其他門市或點餐方式的不算
export const useOrderEntryQuantity = () =>
  useCartStore((state) => {
    const [, , mode, slug] = getEntryPath(state).split(/[/?]/);

    return getCartQuantity(
      state.carts[getCartKey(mode as OrderMode, slug)] ?? {},
    );
  });

export const useOrderEntryPath = () => {
  const entryPath = useCartStore(getEntryPath);
  const entrySlug = entryPath.split(/[/?]/)[3];

  return (organizationSlugs?: string[] | null) => {
    if (!organizationSlugs?.length || organizationSlugs.includes(entrySlug))
      return entryPath;

    return organizationSlugs.length === 1
      ? `${PICKUP_PATHNAME}/${organizationSlugs[0]}`
      : PICKUP_PATHNAME;
  };
};
