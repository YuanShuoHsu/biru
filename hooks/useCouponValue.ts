import { useFormatter, useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import type { CustomerCoupon } from "@/types/coupons";

export const useCouponValue = () => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tAuth = useTranslations("auth");

  return ({
    discountCurrency,
    discountType,
    discountValue,
    freeDrink,
  }: Pick<
    CustomerCoupon,
    "discountCurrency" | "discountType" | "discountValue" | "freeDrink"
  >) =>
    freeDrink
      ? tAuth("coupons.free")
      : discountType === "percentage"
        ? `-${format.number(Number(discountValue))}%`
        : `-${formatMoney(Number(discountValue), discountCurrency)}`;
};
