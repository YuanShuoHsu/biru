import useSWR from "swr";

import { useSession } from "@/hooks/useSession";

import { useTablet } from "@/providers/tablet-provider";

import type { MyPrepaidPurchase } from "@/types/prepaidPlans";

import { fetcher } from "@/utils/fetcher";
import { PREPAID_PURCHASES_KEY } from "@/utils/prepaidTickets";

export const usePrepaidPurchases = (enabled: boolean) => {
  const tablet = useTablet();
  const session = useSession();

  return useSWR<MyPrepaidPurchase[]>(
    session && !tablet && enabled
      ? [PREPAID_PURCHASES_KEY, session.user.id]
      : null,
    ([url]: [string, string]) => fetcher<MyPrepaidPurchase[]>(url),
    { onError: () => {} },
  );
};
