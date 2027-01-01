"use client";

import { useEffect } from "react";
import { useSWRConfig } from "swr";

import { UNSEEN_VOUCHERS_KEY } from "@/hooks/useUnseenVouchers";

import type { ViewVouchersDto } from "@/types/vouchers";

import { fetcher } from "@/utils/fetcher";

const ViewedMarker = ({ viewedAt }: ViewVouchersDto) => {
  const { mutate } = useSWRConfig();

  useEffect(() => {
    fetcher("/api/users/me/vouchers/viewed", {
      body: JSON.stringify({ viewedAt } satisfies ViewVouchersDto),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    })
      .then(() => mutate(UNSEEN_VOUCHERS_KEY))
      .catch(() => {});
  }, [mutate, viewedAt]);

  return null;
};

export default ViewedMarker;
