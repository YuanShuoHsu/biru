import type { PrepaidPlanListResponse } from "@/types/prepaidPlans";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher } from "@/utils/fetcher";

export const getPrepaidPlans = async (organizationSlug: string) => {
  const { data } = await fetcher<PrepaidPlanListResponse>(
    `/api/organizations/${organizationSlug}/prepaid-plans`,
    { headers: await clientIpHeaders() },
  );

  return data;
};
