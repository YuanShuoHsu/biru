import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useEffect, useEffectEvent } from "react";

import { useSharedCartData } from "@/hooks/useSharedCart";

import { useRouter } from "@/i18n/navigation";

import type { OrderReceiptResponse } from "@/types/orders";
import type { RouteParams } from "@/types/routeParams";

import { type FetchError, fetcher } from "@/utils/fetcher";
import { getOrderProgress } from "@/utils/orders";
import { forgetSharedOrder, getSharedOrder } from "@/utils/sharedOrder";

const RETRY_MS = 60_000;

const SHARED_CART_TTL_MS = 2 * 60 * 60 * 1000;

export const useReturnToSharedCart = () => {
  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();

  const { mutate } = useSharedCartData();
  const router = useRouter();

  const { enqueueSnackbar } = useSnackbar();

  const tOrder = useTranslations("order");

  const settle = useEffectEvent(
    (completePath: string, receipt: OrderReceiptResponse) => {
      if (getOrderProgress(receipt) === "success") {
        router.push(completePath);

        return;
      }

      const isRecent =
        Date.now() - new Date(receipt.createdAt).getTime() < SHARED_CART_TTL_MS;
      if (isRecent && receipt.orderStatus === "OrderCancelled")
        enqueueSnackbar(tOrder("sharedCart.unpaidReturned"), {
          variant: "warning",
        });
      void mutate();
    },
  );

  useEffect(() => {
    const completePath = getSharedOrder(organizationSlug);
    if (!completePath) return;

    const params = new URLSearchParams(completePath.split("?")[1]);
    const orderId = params.get("orderId") ?? "";
    const query = new URLSearchParams({
      accessToken: params.get("accessToken") ?? "",
      unpaidOnly: "true",
    });
    let isLeft = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const release = async () => {
      // 背景分頁被瀏覽器重新載入，不是付款的人回來
      if (document.hidden) {
        document.addEventListener("visibilitychange", release, { once: true });

        return;
      }

      try {
        const receipt = await fetcher<OrderReceiptResponse>(
          `/api/organizations/${organizationSlug}/orders/${orderId}/cancellation?${query}`,
          { method: "POST" },
        );
        forgetSharedOrder(organizationSlug, orderId);
        if (!isLeft) settle(completePath, receipt);
      } catch (error) {
        const { status } = error as FetchError;
        if (status === 403 || status === 404)
          forgetSharedOrder(organizationSlug, orderId);
        else if (!isLeft) timer = setTimeout(release, RETRY_MS);
      }
    };

    void release();

    return () => {
      isLeft = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", release);
    };
  }, [organizationSlug]);
};
