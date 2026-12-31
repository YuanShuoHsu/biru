import type { PublicPrepaidPlanListResponse } from "@/types/prepaidPlans";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher } from "@/utils/fetcher";

export const getPrepaidPlans = async () =>
  fetcher<PublicPrepaidPlanListResponse>("/api/prepaid-plans/public", {
    headers: await clientIpHeaders(),
  });
