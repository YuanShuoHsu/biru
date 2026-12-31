import type { MyPrepaidPurchase, PrepaidTicket } from "@/types/prepaidPlans";

export const PREPAID_PURCHASES_KEY = "/api/users/me/prepaid-purchases";

export const isTicketUsable = ({
  isRefunding,
  isReserved,
  status,
}: PrepaidTicket) => status === "unused" && !isRefunding && !isReserved;

export const countUsableTickets = (
  purchases: MyPrepaidPurchase[],
  organizationSlug: string,
) => {
  const counts = new Map<string, number>();

  for (const { catalogItem, redemptionStores, tickets } of purchases) {
    if (!redemptionStores.some(({ slug }) => slug === organizationSlug))
      continue;

    counts.set(
      catalogItem.id,
      (counts.get(catalogItem.id) ?? 0) + tickets.filter(isTicketUsable).length,
    );
  }

  return counts;
};
