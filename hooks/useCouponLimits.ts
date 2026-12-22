import { useFormatter, useTranslations } from "next-intl";

import type { CustomerCoupon } from "@/types/coupons";

export const useCouponLimits = () => {
  const format = useFormatter();

  const tAuth = useTranslations("auth");

  return (coupon: CustomerCoupon, maxNames = Infinity) => {
    if (coupon.scope !== "item") return [];

    const names = [
      ...(coupon.menuItemNames ?? []),
      ...(coupon.menuSectionNames ?? []),
    ];
    const shownNames =
      names.length > maxNames
        ? [
            ...names.slice(0, maxNames),
            tAuth("coupons.moreNames", { count: names.length - maxNames }),
          ]
        : names;

    return [
      names.length > 0
        ? tAuth("coupons.limitedToNames", {
            names: format.list(shownNames, "enumeration"),
          })
        : tAuth("coupons.limitedToItems"),
      coupon.requiredMenuSectionNames?.length &&
        tAuth("coupons.requiredSections", {
          sections: format.list(coupon.requiredMenuSectionNames, {
            type: "disjunction",
          }),
        }),
      coupon.maxDiscountedQuantity &&
        tAuth("coupons.maxDiscountedQuantity", {
          count: coupon.maxDiscountedQuantity,
        }),
    ];
  };
};
