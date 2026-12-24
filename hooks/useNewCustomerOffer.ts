import { useLocale } from "next-intl";
import useSWR from "swr";

import { useTabletMemberBenefits } from "@/hooks/useTabletMemberBenefits";

import type {
  AvailableCoupon,
  SuggestNewCustomerOfferDto,
  SuggestNewCustomerOfferResponse,
} from "@/types/coupons";

import { sendRequest } from "@/utils/fetcher";

interface NewCustomerOfferOptions {
  cart?: SuggestNewCustomerOfferDto;
  isSignedIn: boolean;
  organizationSlug?: string;
}

export const useNewCustomerOffer = ({
  cart,
  isSignedIn,
  organizationSlug,
}: NewCustomerOfferOptions) => {
  const memberGrantId = cart?.memberGrantId;

  const locale = useLocale();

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
    cart?.items.length &&
      availableCoupons?.some(({ newCustomerOnly }) => newCustomerOnly)
      ? [
          `${couponsUrl}/new-customer-suggestion`,
          cart.items,
          cart.mode,
          memberGrantId,
          cart.pickupTime,
        ]
      : null,
    ([url, items, mode, memberGrantId, pickupTime]: [
      string,
      SuggestNewCustomerOfferDto["items"],
      SuggestNewCustomerOfferDto["mode"],
      string | undefined,
      string | undefined,
    ]) =>
      sendRequest<
        SuggestNewCustomerOfferResponse,
        SuggestNewCustomerOfferDto
      >()(url, { arg: { items, memberGrantId, mode, pickupTime } }),
    { onError: () => {}, shouldRetryOnError: false },
  );

  return data?.code ?? "";
};
