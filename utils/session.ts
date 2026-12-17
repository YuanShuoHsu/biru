import { cookies } from "next/headers";
import { cache } from "react";

import { authClient } from "@/lib/auth-client";

import { clientIpHeaders } from "./clientIp";

export const getSession = cache(async () => {
  const cookieStore = await cookies();

  const { data } = await authClient.getSession({
    fetchOptions: {
      headers: {
        cookie: cookieStore.toString(),
        ...(await clientIpHeaders()),
      },
    },
  });

  return data;
});
