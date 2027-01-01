import { cookies } from "next/headers";

import type {
  PrepaidPurchasePause,
  PublicPrepaidPlanListResponse,
} from "@/types/prepaidPlans";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher } from "@/utils/fetcher";
import { PREPAID_PURCHASES_KEY } from "@/utils/prepaidTickets";
import { getSession } from "@/utils/session";

export const getPrepaidPlans = async () =>
  fetcher<PublicPrepaidPlanListResponse>("/api/prepaid-plans/public", {
    headers: await clientIpHeaders(),
  });

export const getPrepaidPausedUntil = async () => {
  if (!(await getSession())) return null;

  const pause = await fetcher<PrepaidPurchasePause>(
    `${PREPAID_PURCHASES_KEY}/pause`,
    {
      headers: {
        cookie: (await cookies()).toString(),
        ...(await clientIpHeaders()),
      },
    },
  ).catch(() => null);

  return pause?.pausedUntil ?? null;
};
