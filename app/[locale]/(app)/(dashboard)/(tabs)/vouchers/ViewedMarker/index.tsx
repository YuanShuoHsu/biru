"use client";

import { useEffect } from "react";

import { useRefreshUnseenVouchers } from "@/hooks/useUnseenVouchers";

import type { ViewVouchersDto } from "@/types/vouchers";

import { fetcher } from "@/utils/fetcher";

const ViewedMarker = ({ viewedAt }: ViewVouchersDto) => {
  const refreshUnseenVouchers = useRefreshUnseenVouchers();

  useEffect(() => {
    fetcher("/api/users/me/vouchers/viewed", {
      body: JSON.stringify({ viewedAt } satisfies ViewVouchersDto),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    })
      .then(refreshUnseenVouchers)
      .catch(() => {});
  }, [refreshUnseenVouchers, viewedAt]);

  return null;
};

export default ViewedMarker;
