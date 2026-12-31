import {
  pointTransactionFilterFieldValues,
  pointTransactionSortFieldValues,
  type components,
} from "@/types/api";

export type MyMemberTier = components["schemas"]["MyMemberTierDto"];
export type MyPoints = components["schemas"]["MyPointsDto"];
export type OrganizationPointTransaction =
  components["schemas"]["OrganizationPointTransactionDto"];
export type PointTransaction = components["schemas"]["PointTransactionDto"];
export type PointTransactionFilterField =
  (typeof pointTransactionFilterFieldValues)[number];
export type PointTransactionSortField =
  (typeof pointTransactionSortFieldValues)[number];
export type PointsCoupon = components["schemas"]["PointsCouponDto"];
export type PublicRedeemableCoupons =
  components["schemas"]["PublicRedeemableCouponsDto"];

export type RedeemPointsDto = components["schemas"]["RedeemPointsDto"];
