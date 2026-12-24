import { cookies } from "next/headers";
import { cache } from "react";

import type { ReservationResponse } from "@/types/reservations";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher } from "@/utils/fetcher";

export const getReservation = cache(
  async (organizationSlug: string, reservationId: string) =>
    fetcher<ReservationResponse>(
      `/api/organizations/${organizationSlug}/reservations/${reservationId}`,
      {
        headers: {
          cookie: (await cookies()).toString(),
          ...(await clientIpHeaders()),
        },
      },
    ),
);
