import type { MyPrepaidPurchase, PrepaidTicket } from "@/types/prepaidPlans";

export const PREPAID_CURRENCY = "TWD";

export const PREPAID_PURCHASES_KEY = "/api/users/me/prepaid-purchases";

export const isTicketUsable = ({
  isRefunding,
  isReserved,
  status,
}: PrepaidTicket) => status === "unused" && !isRefunding && !isReserved;

export const countUsableTickets = (purchases: MyPrepaidPurchase[]) => {
  const counts = new Map<string, number>();

  for (const { catalogItem, tickets } of purchases)
    counts.set(
      catalogItem.id,
      (counts.get(catalogItem.id) ?? 0) + tickets.filter(isTicketUsable).length,
    );

  return counts;
};
