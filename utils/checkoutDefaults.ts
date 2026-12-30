import { cookies } from "next/headers";

import { clientIpHeaders } from "./clientIp";
import { fetcher } from "./fetcher";
import { getSession } from "./session";

import type { CheckoutDefaults } from "@/types/checkoutDefaults";

export const getCheckoutDefaults = async () => {
  if (!(await getSession())) return null;

  return fetcher<CheckoutDefaults>("/api/users/me/checkout-defaults", {
    headers: {
      cookie: (await cookies()).toString(),
      ...(await clientIpHeaders()),
    },
  }).catch(() => null);
};
