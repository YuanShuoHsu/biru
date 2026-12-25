import { cookies } from "next/headers";
import { cache } from "react";

import { clientIpHeaders } from "./clientIp";
import { type FetchError, fetcher } from "./fetcher";

import type { CurrentTabletResponse } from "@/types/tablets";

export const getCurrentTablet = cache(async () => {
  const cookieStore = await cookies();

  try {
    return await fetcher<CurrentTabletResponse>("/api/tablets/current", {
      headers: {
        cookie: cookieStore.toString(),
        ...(await clientIpHeaders()),
      },
    });
  } catch (error) {
    if ((error as FetchError).status === 401) return null;

    throw error;
  }
});
