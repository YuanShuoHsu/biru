"use client";

import { useTranslations } from "next-intl";

import { StyledCardContent } from "@/components/FormCard";

import { Button, Card, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useTablet } from "@/providers/tablet-provider";

import type { WaitlistTicketResponse } from "@/types/waitlist";

const CenterCardContent = styled(StyledCardContent)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(3),
  textAlign: "center",
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

interface TabletWaitlistTicketProps {
  hasRejoined: boolean;
  ticket: WaitlistTicketResponse;
}

const TabletWaitlistTicket = ({
  hasRejoined,
  ticket,
}: TabletWaitlistTicketProps) => {
  const tablet = useTablet();

  const tOrder = useTranslations("order");
  const tTablet = useTranslations("tablet");
  const tWaitlist = useTranslations("waitlist");

  return (
    <>
      <Card variant="outlined">
        <CenterCardContent>
          <BoldTypography variant="h4">
            {tTablet(hasRejoined ? "ticket.rejoinedTitle" : "ticket.title")}
          </BoldTypography>
          <Stack>
            <Typography color="textSecondary" variant="body2">
              {tWaitlist("ticket.number")}
            </Typography>
            <BoldTypography color="primary" variant="h1">
              {ticket.ticketNumber}
            </BoldTypography>
            <Typography variant="h6">
              {tWaitlist("ticket.partySize", { count: ticket.partySize })}
            </Typography>
          </Stack>
          <Typography variant="body1">
            {tWaitlist("ticket.stats.ahead")}{" "}
            {tWaitlist("ticket.stats.aheadValue", { count: ticket.aheadCount })}
          </Typography>
          <Typography variant="body1">{tTablet("ticket.board")}</Typography>
          {tablet?.tablet.purpose === "order" && (
            <Typography variant="body1">
              {tTablet("ticket.seat", { mode: tOrder("mode.dineIn.label") })}
            </Typography>
          )}
          {!hasRejoined && (
            <Typography color="textSecondary" variant="body2">
              {tTablet("ticket.rejoin", { label: tTablet("rejoin.label") })}
            </Typography>
          )}
        </CenterCardContent>
      </Card>
      <Button
        fullWidth
        onClick={tablet?.restart}
        size="large"
        variant="contained"
      >
        {tTablet("ticket.done")}
      </Button>
    </>
  );
};

export default TabletWaitlistTicket;
