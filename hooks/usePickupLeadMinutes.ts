import { useParams } from "next/navigation";
import { useMemo } from "react";
import useSWR from "swr";

import { ORDER_MODE } from "@/constants/orderMode";

import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import type { PrepEstimate } from "@/types/orders";
import type { OrganizationResponse } from "@/types/organizations";

import { getCartLeadTimeMinutes } from "@/utils/menus";

export const usePickupLeadMinutes = (
  organization: Pick<OrganizationResponse, "slug">,
  items: CartItem[],
) => {
  const { mode } = useParams();

  const { menu } = useMenuStore((state) => state);

  const cartLeadTimeMinutes = useMemo(
    () => getCartLeadTimeMinutes(menu, items),
    [items, menu],
  );

  const { data, mutate } = useSWR<PrepEstimate>(
    mode === ORDER_MODE.Pickup
      ? `/api/organizations/${organization.slug}/orders/prep-estimate?leadMinutes=${cartLeadTimeMinutes}`
      : null,
    { onError: () => {} },
  );

  return {
    pickupLeadMinutes: Math.max(
      cartLeadTimeMinutes,
      data?.estimatedMinutes ?? 0,
    ),
    refreshPickupLeadMinutes: mutate,
  };
};
