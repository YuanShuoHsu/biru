import { cacheLife } from "next/cache";

import { fetcher } from "./fetcher";

import { API_ORDER_MODE, ORDER_MODE } from "@/constants/orderMode";

import type { Locale } from "@/i18n/routing";

import type { OrderMenu, OrderMenuItem } from "@/types/menus";
import type { OrganizationResponse } from "@/types/organizations";

const SIGNATURE_LIMIT = 4;

export type SignatureItem = Pick<
  OrderMenuItem,
  "description" | "id" | "imageUrl" | "name"
> &
  Pick<OrderMenuItem["offers"][number], "price" | "priceCurrency">;

// 賣得最好的排前面，剛開店還沒有銷量時照菜單順序補滿
export const getSignatureItems = async (
  organizationId: OrganizationResponse["id"],
  locale: Locale,
): Promise<SignatureItem[]> => {
  "use cache";
  cacheLife("storefront");

  const menu = await fetcher<OrderMenu | null>(
    `/api/organizations/${organizationId}/order-menu?lang=${locale}`,
  );

  return (menu?.sections ?? [])
    .flatMap(({ menuItems }) => menuItems)
    .filter(
      ({ availableModes, imageUrl, offers: [offer] }) =>
        imageUrl &&
        availableModes.includes(API_ORDER_MODE[ORDER_MODE.Pickup]) &&
        offer.availability === "InStock",
    )
    .sort((a, b) => b.sold - a.sold)
    .slice(0, SIGNATURE_LIMIT)
    .map(({ description, id, imageUrl, name, offers: [offer] }) => ({
      description,
      id,
      imageUrl,
      name,
      price: offer.price,
      priceCurrency: offer.priceCurrency,
    }));
};
