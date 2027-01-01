import { ORDER_MODE } from "@/constants/orderMode";

import { useCartStore } from "@/providers/cart-store-provider";

const ORDER_ENTRY_TTL = 2 * 60 * 60 * 1000;

const PICKUP_PATHNAME = `/order/${ORDER_MODE.Pickup}`;

export const useOrderEntryPath = () => {
  const entryPath = useCartStore(({ orderEntry }) =>
    orderEntry && Date.now() - orderEntry.openedAt < ORDER_ENTRY_TTL
      ? orderEntry.path
      : PICKUP_PATHNAME,
  );
  const entrySlug = entryPath.split(/[/?]/)[3];

  return (organizationSlugs?: string[] | null) => {
    if (!organizationSlugs?.length || organizationSlugs.includes(entrySlug))
      return entryPath;

    return organizationSlugs.length === 1
      ? `${PICKUP_PATHNAME}/${organizationSlugs[0]}`
      : PICKUP_PATHNAME;
  };
};
