"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useEffectEvent } from "react";

import { useAuthStore } from "@/providers/auth-store-provider";

import type { Organization } from "@/types/organizations";
import type {
  SeatWaitlistTicketsDto,
  SeatWaitlistTicketsResponse,
} from "@/types/waitlist";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import {
  heldWaitlistTicketIds,
  releaseWaitlistTickets,
} from "@/utils/waitlistTickets";

interface WaitlistTableSeatProps {
  organizationSlug: Organization["slug"];
}

const WaitlistTableSeat = ({ organizationSlug }: WaitlistTableSeatProps) => {
  const isSignedIn = useAuthStore((state) => !!state.session);

  const format = useFormatter();
  const tWaitlist = useTranslations("waitlist");

  const onSeated = useEffectEvent(
    (tickets: SeatWaitlistTicketsResponse["tickets"]) => {
      if (!tickets.length) return;

      releaseWaitlistTickets(tickets.map(({ id }) => id));
      enqueueSnackbar(
        tWaitlist("tableSeat.success", {
          ticketNumbers: format.list(
            tickets.map(({ ticketNumber }) => ticketNumber),
            { type: "conjunction" },
          ),
        }),
        { variant: "success" },
      );
    },
  );

  useEffect(() => {
    const ticketIds = heldWaitlistTicketIds();
    if (!ticketIds.length && !isSignedIn) return;

    fetcher<SeatWaitlistTicketsResponse>(
      `/api/organizations/${organizationSlug}/waitlist/tickets/seat`,
      {
        body: JSON.stringify({
          ticketIds,
        } satisfies SeatWaitlistTicketsDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    )
      .then(({ tickets }) => {
        onSeated(tickets);
      })
      .catch((error) => {
        if (ticketIds.length)
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      });
  }, [isSignedIn, organizationSlug]);

  return null;
};

export default WaitlistTableSeat;
