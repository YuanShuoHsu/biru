"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { StyledCardContent } from "@/components/FormCard";

import { useTabletTicketDetails } from "@/hooks/useTabletTicketDetails";

import { Button, Card, DialogContentText, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Organization } from "@/types/organizations";
import type {
  NoShowWaitlistTicket,
  RejoinWaitlistDto,
  RejoinWaitlistResponse,
  WaitlistTicketResponse,
} from "@/types/waitlist";

import { fetcher } from "@/utils/fetcher";

const POLL_INTERVAL_MS = 15_000;

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

interface TabletRejoinProps {
  defaultOpen?: boolean;
  onRejoined: (ticket: WaitlistTicketResponse) => void;
  organizationSlug: Organization["slug"];
}

const TabletRejoin = ({
  defaultOpen = false,
  onRejoined,
  organizationSlug,
}: TabletRejoinProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const [isOpen, setIsOpen] = useState(defaultOpen);

  const getDetails = useTabletTicketDetails();

  const tTablet = useTranslations("tablet");

  const ticketsUrl = `/api/organizations/${organizationSlug}/waitlist/tickets`;

  const { data: tickets, mutate } = useSWR<NoShowWaitlistTicket[]>(
    `${ticketsUrl}/no-show`,
    { refreshInterval: POLL_INTERVAL_MS },
  );

  const handleRejoin = async ({ id, ticketNumber }: NoShowWaitlistTicket) => {
    const { ticket } = await fetcher<RejoinWaitlistResponse>(
      `${ticketsUrl}/rejoin`,
      {
        body: JSON.stringify({ ticketIds: [id] } satisfies RejoinWaitlistDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    );

    if (ticket) {
      onRejoined(ticket);
      return;
    }

    enqueueSnackbar(tTablet("rejoin.unavailable", { ticketNumber }), {
      variant: "error",
    });
    await mutate();
  };

  const handleRejoinDialog = (ticket: NoShowWaitlistTicket) =>
    setDialog({
      content: (
        <DialogContentText>
          {tTablet.rich("rejoin.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
            details: getDetails(ticket),
            ticketNumber: ticket.ticketNumber,
          })}
        </DialogContentText>
      ),
      onConfirm: () => handleRejoin(ticket),
      open: true,
      title: tTablet("rejoin.label"),
    });

  if (!tickets?.length) return null;

  if (!isOpen)
    return (
      <Button
        fullWidth
        onClick={() => setIsOpen(true)}
        size="large"
        variant="outlined"
      >
        {tTablet("rejoin.label")}
      </Button>
    );

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tTablet("rejoin.label")}
        </BoldTypography>
        <Typography color="textSecondary" variant="body2">
          {tTablet("rejoin.description")}
        </Typography>
        {tickets.map((ticket) => (
          <Button
            fullWidth
            key={ticket.id}
            onClick={() => handleRejoinDialog(ticket)}
            size="large"
            variant="outlined"
          >
            {tTablet("rejoin.number", {
              details: getDetails(ticket),
              ticketNumber: ticket.ticketNumber,
            })}
          </Button>
        ))}
      </StyledCardContent>
    </Card>
  );
};

export default TabletRejoin;
