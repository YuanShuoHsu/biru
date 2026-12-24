"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useEffectEvent } from "react";

import { useRouter } from "@/i18n/navigation";

import { useAuthStore } from "@/providers/auth-store-provider";

import type { Organization } from "@/types/organizations";
import type {
  RejoinWaitlistDto,
  RejoinWaitlistResponse,
} from "@/types/waitlist";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { heldWaitlistTicketIds } from "@/utils/waitlistTickets";

interface WaitlistRejoinProps {
  organizationSlug: Organization["slug"];
}

const WaitlistRejoin = ({ organizationSlug }: WaitlistRejoinProps) => {
  const isSignedIn = useAuthStore((state) => !!state.session);

  const router = useRouter();

  const tWaitlist = useTranslations("waitlist");

  const onRejoined = useEffectEvent(
    (ticket: RejoinWaitlistResponse["ticket"]) => {
      if (!ticket) return;

      enqueueSnackbar(
        tWaitlist("rejoin.success", {
          count: ticket.aheadCount,
          ticketNumber: ticket.ticketNumber,
        }),
        { variant: "success" },
      );
      router.replace(`/waitlist/${organizationSlug}/${ticket.id}`);
    },
  );

  useEffect(() => {
    const ticketIds = heldWaitlistTicketIds();
    if (!ticketIds.length && !isSignedIn) return;

    fetcher<RejoinWaitlistResponse>(
      `/api/organizations/${organizationSlug}/waitlist/tickets/rejoin`,
      {
        body: JSON.stringify({ ticketIds } satisfies RejoinWaitlistDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    )
      .then(({ ticket }) => {
        onRejoined(ticket);
      })
      .catch((error) => {
        if (ticketIds.length)
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      });
  }, [isSignedIn, organizationSlug]);

  return null;
};

export default WaitlistRejoin;
