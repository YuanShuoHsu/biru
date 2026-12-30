import { cookies } from "next/headers";
import { cache } from "react";

import { clientIpHeaders } from "./clientIp";
import { fetcher } from "./fetcher";

import type { OrganizationResponse } from "@/types/organizations";
import type { TrialAccessResponse } from "@/types/orders";

export const canPlaceTrialOrder = cache(
  async (organizationSlug: OrganizationResponse["slug"]) => {
    const { allowed } = await fetcher<TrialAccessResponse>(
      `/api/organizations/${organizationSlug}/orders/trial-access`,
      {
        headers: {
          cookie: (await cookies()).toString(),
          ...(await clientIpHeaders()),
        },
      },
    ).catch(() => ({ allowed: false }));

    return allowed;
  },
);
