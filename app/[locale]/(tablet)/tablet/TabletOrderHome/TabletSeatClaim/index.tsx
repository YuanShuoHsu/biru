"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";

import { CenterStack } from "../styled";

import {
  Avatar,
  Button,
  DialogContentText,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Organization } from "@/types/organizations";
import type {
  CalledWaitlistTicket,
  SeatWaitlistTicketsDto,
  SeatWaitlistTicketsResponse,
} from "@/types/waitlist";

import { fetcher } from "@/utils/fetcher";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  maxWidth: theme.breakpoints.values.sm,
  width: "100%",
}));

const TicketButton = styled(Button)(({ theme }) => ({
  fontSize: theme.typography.h6.fontSize,
  paddingBlock: theme.spacing(2),
}));

interface TabletSeatClaimProps {
  onBack: () => void;
  onSeated: () => void;
  onSkip: () => void;
  onUnavailable: (ticketId: CalledWaitlistTicket["id"]) => void;
  organizationSlug: Organization["slug"];
  tickets: CalledWaitlistTicket[];
}

const TabletSeatClaim = ({
  onBack,
  onSeated,
  onSkip,
  onUnavailable,
  organizationSlug,
  tickets,
}: TabletSeatClaimProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tTablet = useTranslations("tablet");
  const tWaitlist = useTranslations("waitlist");

  const handleSeat = async ({ id, ticketNumber }: CalledWaitlistTicket) => {
    const { tickets: seated } = await fetcher<SeatWaitlistTicketsResponse>(
      `/api/organizations/${organizationSlug}/waitlist/tickets/seat`,
      {
        body: JSON.stringify({
          ticketIds: [id],
        } satisfies SeatWaitlistTicketsDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      },
    );

    if (!seated.length) {
      enqueueSnackbar(tTablet("claim.unavailable", { ticketNumber }), {
        variant: "error",
      });
      onUnavailable(id);
      return;
    }

    enqueueSnackbar(
      tWaitlist("tableSeat.success", { ticketNumbers: ticketNumber }),
      { variant: "success" },
    );
    onSeated();
  };

  const handleSeatDialog = (ticket: CalledWaitlistTicket) =>
    setDialog({
      content: (
        <DialogContentText>
          {tTablet.rich("claim.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
            phoneSuffix: ticket.phoneSuffix,
            ticketNumber: ticket.ticketNumber,
          })}
        </DialogContentText>
      ),
      onConfirm: () => handleSeat(ticket),
      open: true,
      title: tTablet("claim.label"),
    });

  return (
    <CenterStack>
      <Typography align="center" component="h1" variant="h4">
        {tTablet("claim.title")}
      </Typography>
      <Typography align="center" color="textSecondary">
        {tTablet("claim.description")}
      </Typography>
      <StyledStack>
        {tickets.map((ticket) => {
          const { id, member, phoneSuffix, ticketNumber } = ticket;

          return (
            <TicketButton
              fullWidth
              key={id}
              onClick={() => handleSeatDialog(ticket)}
              startIcon={
                member && (
                  <Avatar alt="" src={member.image ?? undefined}>
                    {[...member.name][0]}
                  </Avatar>
                )
              }
              variant="outlined"
            >
              {member
                ? tTablet("claim.memberNumber", {
                    memberName: member.name,
                    phoneSuffix,
                    ticketNumber,
                  })
                : tTablet("claim.number", { phoneSuffix, ticketNumber })}
            </TicketButton>
          );
        })}
        <TicketButton fullWidth onClick={onSkip} variant="contained">
          {tTablet("claim.skip")}
        </TicketButton>
      </StyledStack>
      <Button onClick={onBack} size="large">
        {tTablet("home.back")}
      </Button>
    </CenterStack>
  );
};

export default TabletSeatClaim;
