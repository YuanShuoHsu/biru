"use client";

import { useLocale } from "next-intl";
import { useParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useEffect } from "react";
import { useSWRConfig } from "swr";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import { API_ORDER_MODE } from "@/constants/orderMode";

import { useSocketConnection } from "@/hooks/useSocketConnection";

import { useMenuStore } from "@/providers/menu-store-provider";

import type { OrderMenu } from "@/types/menus";
import type { RouteParams } from "@/types/routeParams";

import { getErrorMessage } from "@/utils/errors";
import { scopeMenuToMode } from "@/utils/menus";

const REPRICED_ENDPOINTS = [
  "coupons/validate",
  "orders/expected-points",
  "orders/quote",
];

interface MenuSocketInitializerProps {
  organizationId: string;
}

const MenuSocketInitializer = ({
  organizationId,
}: MenuSocketInitializerProps) => {
  const locale = useLocale();
  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();
  const apiMode = API_ORDER_MODE[mode];

  const { mutate } = useSWRConfig();

  const { setMenu } = useMenuStore((state) => state);

  const { enqueueSnackbar } = useSnackbar();

  const { isConnected } = useSocketConnection(menuSocket);

  useEffect(() => {
    if (!isConnected) return;

    const joinOrderMenu = () =>
      joinMenuRoom<OrderMenu | null>(
        "orderMenu",
        { organizationId, lang: locale },
        {
          onError: (error, retrying) => {
            if (!retrying)
              enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          },
          onJoined: (response) => {
            setMenu({ menu: response && scopeMenuToMode(response, apiMode) });
            void mutate(
              (key) =>
                Array.isArray(key) &&
                REPRICED_ENDPOINTS.some(
                  (endpoint) =>
                    key[0] ===
                    `/api/organizations/${organizationSlug}/${endpoint}`,
                ),
            );
          },
        },
      );

    let stopJoining = joinOrderMenu();

    const handleMenuUpdated = () => {
      stopJoining();
      stopJoining = joinOrderMenu();
    };

    menuSocket.on("menuUpdated", handleMenuUpdated);

    return () => {
      stopJoining();
      menuSocket.off("menuUpdated", handleMenuUpdated);
      menuSocket.emit("leaveOrderMenu", { organizationId });
    };
  }, [
    apiMode,
    enqueueSnackbar,
    isConnected,
    locale,
    mutate,
    organizationId,
    organizationSlug,
    setMenu,
  ]);

  return null;
};

export default MenuSocketInitializer;
