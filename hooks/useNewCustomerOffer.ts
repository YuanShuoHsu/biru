import { useLocale } from "next-intl";
import { useParams } from "next/navigation";
import useSWR from "swr";

import { API_ORDER_MODE } from "@/constants/orderMode";

import type { OrderCartItem } from "@/hooks/useCartOrderItems";
import { useTabletMemberBenefits } from "@/hooks/useTabletMemberBenefits";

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
  memberGrantId?: string,
) => {
  const locale = useLocale();

  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();

  const couponsUrl = `/api/organizations/${organizationSlug}/coupons`;

  const { data: sessionCoupons } = useSWR<AvailableCoupon[]>(
    isSignedIn && !memberGrantId
      ? `${couponsUrl}/available?lang=${locale}`
      : null,
  );
  const { data: memberBenefits } = useTabletMemberBenefits(memberGrantId);
  const availableCoupons = memberGrantId
    ? memberBenefits?.coupons
    : sessionCoupons;

  const { data } = useSWR(
    items.length &&
      availableCoupons?.some(({ newCustomerOnly }) => newCustomerOnly)
      ? [
          `${couponsUrl}/new-customer-suggestion`,
          items,
          API_ORDER_MODE[mode],
          memberGrantId,
        ]
      : null,
    ([url, items, mode, memberGrantId]: [
      string,
      SuggestNewCustomerOfferDto["items"],
      SuggestNewCustomerOfferDto["mode"],
      string | undefined,
    ]) =>
      sendRequest<
        SuggestNewCustomerOfferResponse,
        SuggestNewCustomerOfferDto
      >()(url, { arg: { items, memberGrantId, mode } }),
    { onError: () => {}, shouldRetryOnError: false },
  );

  return data?.code ?? "";
};
