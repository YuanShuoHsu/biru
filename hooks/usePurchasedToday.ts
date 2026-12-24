import { useParams } from "next/navigation";
import { useMemo } from "react";
import useSWR from "swr";

import { useSession } from "@/hooks/useSession";

import { useTablet } from "@/providers/tablet-provider";

import type { ModifierPurchasedToday, PurchasedToday } from "@/types/orders";
import type { RouteParams } from "@/types/routeParams";

import { fetcher } from "@/utils/fetcher";

export const usePurchasedToday = () => {
  const session = useSession();
  const tablet = useTablet();

  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();
  const query = new URLSearchParams({ organizationSlug });

  const { data, mutate } = useSWR<PurchasedToday[]>(
    session
      ? [`/api/users/me/purchased-today?${query}`, session.user.id]
      : null,
    ([url]: [string, string]) => fetcher<PurchasedToday[]>(url),
    { onError: () => {} },
  );

  const { data: modifierData, mutate: mutateModifiers } = useSWR<
    ModifierPurchasedToday[]
  >(
    session
      ? [`/api/users/me/purchased-today/modifiers?${query}`, session.user.id]
      : null,
    ([url]: [string, string]) => fetcher<ModifierPurchasedToday[]>(url),
    { onError: () => {} },
  );

  const purchased = useMemo(
    () =>
      new Map(data?.map(({ menuItemId, quantity }) => [menuItemId, quantity])),
    [data],
  );

  const modifiersPurchased = useMemo(
    () =>
      new Map(
        modifierData?.map(({ modifierId, quantity }) => [modifierId, quantity]),
      ),
    [modifierData],
  );

  return {
    getModifierPurchasedToday: (modifierId: string) =>
      modifiersPurchased.get(modifierId) ?? 0,
    getPurchasedToday: (menuItemId: string) => purchased.get(menuItemId) ?? 0,
    // 平板的訂單一律算訪客，即使瀏覽器留有登入
    isMember: !!session && !tablet,
    refreshPurchasedToday: () => Promise.all([mutate(), mutateModifiers()]),
  };
};
