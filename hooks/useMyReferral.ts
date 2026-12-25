"use client";

import useSWR from "swr";

import type { MyReferralResponse } from "@/types/referrals";

export const useMyReferral = (enabled: boolean) =>
  useSWR<MyReferralResponse>(enabled ? "/api/users/me/referral" : null, {
    onError: () => {},
  });
