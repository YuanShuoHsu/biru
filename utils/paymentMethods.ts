import { cookies } from "next/headers";

import { clientIpHeaders } from "./clientIp";
import { fetcher } from "./fetcher";

import type { ApiOrderMode } from "@/types/orderMode";
import type { PaymentAvailability } from "@/types/orders";
import type { OrganizationResponse } from "@/types/organizations";

export const getPaymentMethods = async (
  organizationSlug: OrganizationResponse["slug"],
  mode: ApiOrderMode,
) => {
  const cookieStore = await cookies();

  return fetcher<PaymentAvailability[]>(
    `/api/organizations/${organizationSlug}/orders/payment-methods?mode=${mode}`,
    {
      headers: {
        cookie: cookieStore.toString(),
        ...(await clientIpHeaders()),
      },
    },
  );
};
