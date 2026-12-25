import { useFormatter, useTranslations } from "next-intl";

import type { CustomerCoupon } from "@/types/coupons";

export const useCouponLimits = () => {
  const format = useFormatter();

  const tAuth = useTranslations("auth");

  return (coupon: CustomerCoupon, maxNames = Infinity) => {
    const customerLimits = coupon.newCustomerOnly
      ? [tAuth("coupons.newCustomerOnly")]
      : [];
    if (coupon.scope !== "item") return customerLimits;
    if (coupon.freeDrink)
      return [...customerLimits, tAuth("coupons.freeDrink")];

    const listNames = (
      names: string[],
      type: "conjunction" | "disjunction",
    ) => {
      const uniqueNames = [...new Set(names)];

      return format.list(
        uniqueNames.length > maxNames
          ? [
              ...uniqueNames.slice(0, maxNames),
              tAuth("coupons.moreNames", {
                count: uniqueNames.length - maxNames,
              }),
            ]
          : uniqueNames,
        { type },
      );
    };

    const names = [
      ...(coupon.menuItemNames ?? []),
      ...(coupon.menuSectionNames ?? []),
    ];
    const requiredNames = coupon.requiredMenuSectionNames;

    return [
      ...customerLimits,
      names.length > 0
        ? tAuth("coupons.limitedToNames", {
            names: listNames(names, "conjunction"),
          })
        : tAuth("coupons.limitedToItems"),
      requiredNames &&
        (requiredNames.length > 0
          ? tAuth("coupons.requiredSections", {
              sections: listNames(requiredNames, "disjunction"),
            })
          : tAuth("coupons.requiredSpecificSections")),
      coupon.maxDiscountedQuantity &&
        tAuth("coupons.maxDiscountedQuantity", {
          count: coupon.maxDiscountedQuantity,
        }),
    ];
  };
};
