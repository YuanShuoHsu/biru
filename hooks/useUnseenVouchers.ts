"use client";

import useSWR from "swr";

import { useSession } from "@/hooks/useSession";

import type { UnseenVouchers } from "@/types/vouchers";

export const UNSEEN_VOUCHERS_KEY = "/api/users/me/vouchers/unseen";

export const useUnseenVouchers = () => {
  const session = useSession();

  return useSWR<UnseenVouchers>(session ? UNSEEN_VOUCHERS_KEY : null, {
    onError: () => {},
  });
};
