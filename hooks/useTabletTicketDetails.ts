import { useFormatter, useTranslations } from "next-intl";

import type { NoShowWaitlistTicket } from "@/types/waitlist";

export const useTabletTicketDetails = () => {
  const format = useFormatter();

  const tTablet = useTranslations("tablet");
  const tWaitlist = useTranslations("waitlist");

  return ({ createdAt, partySize, phoneSuffix }: NoShowWaitlistTicket) =>
    tTablet("ticket.details", {
      partySize: tWaitlist("ticket.partySize", { count: partySize }),
      phoneSuffix,
      time: format.dateTime(new Date(createdAt), "time"),
    });
};
