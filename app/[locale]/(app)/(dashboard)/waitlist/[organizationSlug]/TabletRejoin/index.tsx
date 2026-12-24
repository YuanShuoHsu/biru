"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { StyledCardContent } from "@/components/FormCard";

import {
  Alert,
  Button,
  Card,
  DialogContentText,
  Typography,
} from "@mui/material";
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

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

interface TabletRejoinProps {
  onRejoined: (ticket: WaitlistTicketResponse) => void;
  organizationSlug: Organization["slug"];
}

const TabletRejoin = ({ onRejoined, organizationSlug }: TabletRejoinProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const [isOpen, setIsOpen] = useState(false);

  const tTablet = useTranslations("tablet");

  const ticketsUrl = `/api/organizations/${organizationSlug}/waitlist/tickets`;

  const {
    data: tickets,
    isLoading,
    mutate,
  } = useSWR<NoShowWaitlistTicket[]>(isOpen ? `${ticketsUrl}/no-show` : null);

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
            phoneSuffix: ticket.phoneSuffix,
            ticketNumber: ticket.ticketNumber,
          })}
        </DialogContentText>
      ),
      onConfirm: () => handleRejoin(ticket),
      open: true,
      title: tTablet("rejoin.label"),
    });

  if (!tickets)
    return (
      <Button
        fullWidth
        loading={isLoading}
        onClick={() => {
          setIsOpen(true);
          if (isOpen) mutate();
        }}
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
        {tickets.length ? (
          <>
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
                  phoneSuffix: ticket.phoneSuffix,
                  ticketNumber: ticket.ticketNumber,
                })}
              </Button>
            ))}
          </>
        ) : (
          <Alert severity="info">{tTablet("rejoin.empty")}</Alert>
        )}
      </StyledCardContent>
    </Card>
  );
};

export default TabletRejoin;
