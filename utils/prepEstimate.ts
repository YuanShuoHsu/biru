import type { PrepEstimate } from "@/types/orders";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher } from "@/utils/fetcher";

export const getPrepEstimate = async (organizationSlug: string) =>
  fetcher<PrepEstimate>(
    `/api/organizations/${organizationSlug}/orders/prep-estimate`,
    { headers: await clientIpHeaders() },
  ).catch(() => null);
