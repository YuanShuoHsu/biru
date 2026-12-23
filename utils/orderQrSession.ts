import { cookies } from "next/headers";
import { cache } from "react";

import { clientIpHeaders } from "./clientIp";
import { getCurrentTablet } from "./currentTablet";
import { type FetchError, fetcher } from "./fetcher";

import { API_ORDER_MODE, ORDER_MODE } from "@/constants/orderMode";

import type { OrganizationResponse } from "@/types/organizations";
import type { OrderQrSessionResponse } from "@/types/orders";

const getOrderQrSession = cache(
  async (organizationSlug: OrganizationResponse["slug"]) => {
    const cookieStore = await cookies();

    try {
      return await fetcher<OrderQrSessionResponse>(
        `/api/organizations/${organizationSlug}/order-qr-sessions/current`,
        {
          headers: {
            cookie: cookieStore.toString(),
            ...(await clientIpHeaders()),
          },
        },
      );
    } catch (error) {
      if ((error as FetchError).status === 404) return null;

      throw error;
    }
  },
);

export const hasOrderAccess = async (
  organizationSlug: OrganizationResponse["slug"],
  mode: string,
  tableNumber: string | string[] | undefined,
) => {
  if (mode === ORDER_MODE.Pickup) return true;

  if (
    mode !== ORDER_MODE.Counter &&
    mode !== ORDER_MODE.DineIn &&
    mode !== ORDER_MODE.DriveThru
  )
    return false;

  const qrSession = await getOrderQrSession(organizationSlug);
  if (
    qrSession?.mode === API_ORDER_MODE[mode] &&
    (mode !== ORDER_MODE.DineIn ||
      qrSession.tableNumber === Number(tableNumber))
  )
    return true;

  if (mode === ORDER_MODE.DriveThru) return false;

  const tablet = await getCurrentTablet();

  return (
    tablet?.purpose === "order" &&
    tablet.organizationSlug === organizationSlug &&
    (mode === ORDER_MODE.Counter ||
      (Number(tableNumber) >= 1 &&
        Number(tableNumber) <= (tablet.dineInTableCount ?? 0)))
  );
};
