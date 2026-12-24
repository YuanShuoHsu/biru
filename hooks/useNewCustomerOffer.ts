import { useLocale } from "next-intl";
import { useParams } from "next/navigation";
import useSWR from "swr";

import { API_ORDER_MODE } from "@/constants/orderMode";

import type { OrderCartItem } from "@/hooks/useCartOrderItems";

import type {
  AvailableCoupon,
  SuggestNewCustomerOfferDto,
  SuggestNewCustomerOfferResponse,
} from "@/types/coupons";
import type { RouteParams } from "@/types/routeParams";

import { sendRequest } from "@/utils/fetcher";

export const useNewCustomerOffer = (
  items: OrderCartItem[],
  isSignedIn: boolean,
) => {
  const locale = useLocale();

  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();

  const couponsUrl = `/api/organizations/${organizationSlug}/coupons`;

  const { data: availableCoupons } = useSWR<AvailableCoupon[]>(
    isSignedIn ? `${couponsUrl}/available?lang=${locale}` : null,
  );

  const { data } = useSWR(
    items.length &&
      availableCoupons?.some(({ newCustomerOnly }) => newCustomerOnly)
      ? [`${couponsUrl}/new-customer-suggestion`, items, API_ORDER_MODE[mode]]
      : null,
    ([url, items, mode]: [
      string,
      SuggestNewCustomerOfferDto["items"],
      SuggestNewCustomerOfferDto["mode"],
    ]) =>
      sendRequest<
        SuggestNewCustomerOfferResponse,
        SuggestNewCustomerOfferDto
      >()(url, { arg: { items, mode } }),
    { onError: () => {}, shouldRetryOnError: false },
  );

  return data?.code ?? "";
};
