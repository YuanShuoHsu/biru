"use client";

import { useCallback } from "react";
import useSWR, { useSWRConfig } from "swr";

import { useSession } from "@/hooks/useSession";

import type { UnseenVouchers } from "@/types/vouchers";

import { fetcher } from "@/utils/fetcher";

const UNSEEN_VOUCHERS_URL = "/api/users/me/vouchers/unseen";

export const useUnseenVouchers = () => {
  const session = useSession();

  return useSWR<UnseenVouchers>(
    session ? [UNSEEN_VOUCHERS_URL, session.user.id] : null,
    ([url]: [string, string]) => fetcher<UnseenVouchers>(url),
    { onError: () => {} },
  );
};

export const useRefreshUnseenVouchers = () => {
  const { mutate } = useSWRConfig();

  return useCallback(
    () => mutate((key) => Array.isArray(key) && key[0] === UNSEEN_VOUCHERS_URL),
    [mutate],
  );
};
