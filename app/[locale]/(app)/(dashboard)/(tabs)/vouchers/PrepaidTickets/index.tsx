"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import RefundForm, { REFUND_FORM_ID } from "./RefundForm";

import CustomizedAccordions from "@/components/CustomizedAccordions";
import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";
import VoucherReminderChip from "@/components/VoucherReminderChip";

import { ORDER_MODE } from "@/constants/orderMode";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useRedemptionStoresLabel } from "@/hooks/useRedemptionStoresLabel";

import { useRouter } from "@/i18n/navigation";

import { Button, Chip, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { MyPrepaidPurchase, PrepaidTicket } from "@/types/prepaidPlans";

import { localize } from "@/utils/locale";
import { isTicketUsable } from "@/utils/prepaidTickets";

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const SummaryStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(0.5),
}));

const RowStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
  justifyContent: "space-between",
}));

const NameStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const SetStack = styled(RowStack)({
  flex: 1,
});

const DetailsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
  padding: theme.spacing(2),
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
  justifyContent: "flex-end",
}));

const TicketNoTypography = styled(Typography)({
  wordBreak: "break-all",
});

const getTicketStatus = ({
  isRefunding,
  isReserved,
  status,
}: PrepaidTicket) => {
  if (status !== "unused") return status;
  if (isRefunding) return "refunding";

  return isReserved ? "reserved" : status;
};

interface UsableCountProps {
  children: React.ReactNode;
  tickets: PrepaidTicket[];
}

const UsableCount = ({ children, tickets }: UsableCountProps) => {
  const tPrepaid = useTranslations("prepaid");

  const refundStatus =
    !tickets.some(isTicketUsable) &&
    (["refunding", "refunded"] as const).find((status) =>
      tickets.some((ticket) => getTicketStatus(ticket) === status),
    );

  return refundStatus ? (
    <Chip
      label={tPrepaid(`tickets.status.${refundStatus}`)}
      size="small"
      variant="outlined"
    />
  ) : (
    children
  );
};

interface TicketRowProps {
  ticket: PrepaidTicket;
}

const TicketRow = ({ ticket }: TicketRowProps) => {
  const tPrepaid = useTranslations("prepaid");

  const status = getTicketStatus(ticket);

  return (
    <RowStack direction="row">
      <Stack>
        <Typography variant="body2">
          {tPrepaid(`tickets.type.${ticket.type}`)}
        </Typography>
        {ticket.ticketNo && (
          <TicketNoTypography color="textSecondary" variant="caption">
            {tPrepaid("tickets.ticketNo", { ticketNo: ticket.ticketNo })}
          </TicketNoTypography>
        )}
      </Stack>
      <Chip
        color={status === "unused" ? "success" : "default"}
        label={tPrepaid(`tickets.status.${status}`)}
        size="small"
        variant="outlined"
      />
    </RowStack>
  );
};

interface PrepaidTicketsProps {
  purchases: MyPrepaidPurchase[];
}

const PrepaidTickets = ({ purchases }: PrepaidTicketsProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const router = useRouter();

  const [expanded, setExpanded] = useState<string | false>(false);

  const format = useFormatter();

  const locale = useLocale();

  const redemptionStoresLabel = useRedemptionStoresLabel();

  const tPrepaid = useTranslations("prepaid");

  const handleChange =
    (panel: string) => (_: React.SyntheticEvent, newExpanded: boolean) =>
      setExpanded(newExpanded ? panel : false);

  const handleRefund = (purchase: MyPrepaidPurchase) =>
    setDialog({
      confirmText: tPrepaid("tickets.refund.next"),
      content: <RefundForm onSettled={router.refresh} purchase={purchase} />,
      formId: REFUND_FORM_ID,
      open: true,
      title: tPrepaid("tickets.refund.title"),
    });

  const formatDate = (date: string) =>
    format.dateTime(new Date(date), {
      dateStyle: "medium",
      timeZone: STORE_TIMEZONE,
    });

  const isUsable = purchases.some(({ tickets }) =>
    tickets.some(isTicketUsable),
  );

  return (
    <FormCard>
      <StyledCardHeader
        title={
          <BoldTypography color="primary" variant="h6">
            {tPrepaid("label")}
          </BoldTypography>
        }
      />
      <StyledCardContent>
        {purchases.length === 0 && (
          <Typography color="textSecondary" variant="body2">
            {tPrepaid("tickets.empty")}
          </Typography>
        )}
        {purchases.map((purchase) => {
          const {
            catalogItem,
            confirmationNumber,
            escrowExpiresOn,
            isIssueOverdue,
            isRefundable,
            isNew,
            issuedAt,
            orderId,
            planName,
            purchasedAt,
            redemptionStores,
            tickets,
          } = purchase;
          const hasSeveralSets = tickets.some(({ setNumber }) => setNumber > 1);

          return (
            <CustomizedAccordions
              expanded={expanded === orderId}
              key={orderId}
              onChange={handleChange(orderId)}
              summary={
                <SummaryStack>
                  <RowStack direction="row">
                    <NameStack direction="row">
                      <BoldTypography variant="subtitle2">
                        {localize(planName, locale)}
                      </BoldTypography>
                      {isNew && <VoucherReminderChip reminder="new" />}
                    </NameStack>
                    {issuedAt && (
                      <UsableCount tickets={tickets}>
                        <BoldTypography color="primary" variant="subtitle2">
                          {tPrepaid("tickets.usable", {
                            count: tickets.filter(isTicketUsable).length,
                          })}
                        </BoldTypography>
                      </UsableCount>
                    )}
                  </RowStack>
                  <Typography color="textSecondary" variant="caption">
                    {tPrepaid("plan.redeems", {
                      name: localize(catalogItem.name, locale),
                    })}
                  </Typography>
                  <Typography color="textSecondary" variant="caption">
                    {redemptionStoresLabel(redemptionStores)}
                  </Typography>
                  {!issuedAt && (
                    <Typography color="warning" variant="caption">
                      {tPrepaid(
                        isRefundable
                          ? "tickets.issueFailed"
                          : isIssueOverdue
                            ? "tickets.issueOverdue"
                            : "tickets.issuing",
                      )}
                    </Typography>
                  )}
                </SummaryStack>
              }
            >
              <DetailsStack>
                <Stack>
                  <Typography color="textSecondary" variant="caption">
                    {tPrepaid("tickets.purchased", {
                      date: formatDate(purchasedAt),
                    })}
                  </Typography>
                  {confirmationNumber && (
                    <Typography color="textSecondary" variant="caption">
                      {tPrepaid("tickets.orderNumber", {
                        orderNumber: confirmationNumber,
                      })}
                    </Typography>
                  )}
                  {escrowExpiresOn && (
                    <Typography color="textSecondary" variant="caption">
                      {tPrepaid("tickets.escrowExpiresOn", {
                        date: formatDate(escrowExpiresOn),
                      })}
                    </Typography>
                  )}
                </Stack>
                {hasSeveralSets
                  ? [...new Set(tickets.map(({ setNumber }) => setNumber))].map(
                      (setNumber) => {
                        const setTickets = tickets.filter(
                          (ticket) => ticket.setNumber === setNumber,
                        );

                        return (
                          <CustomizedAccordions
                            key={setNumber}
                            summary={
                              <SetStack direction="row">
                                <BoldTypography variant="subtitle2">
                                  {tPrepaid("tickets.set", {
                                    number: setNumber,
                                  })}
                                </BoldTypography>
                                <UsableCount tickets={setTickets}>
                                  <Typography
                                    color="textSecondary"
                                    variant="body2"
                                  >
                                    {tPrepaid("tickets.usable", {
                                      count:
                                        setTickets.filter(isTicketUsable)
                                          .length,
                                    })}
                                  </Typography>
                                </UsableCount>
                              </SetStack>
                            }
                          >
                            <DetailsStack>
                              {setTickets.map((ticket) => (
                                <TicketRow key={ticket.id} ticket={ticket} />
                              ))}
                            </DetailsStack>
                          </CustomizedAccordions>
                        );
                      },
                    )
                  : tickets.map((ticket) => (
                      <TicketRow key={ticket.id} ticket={ticket} />
                    ))}
                {isRefundable && (
                  <ActionsStack direction="row">
                    <Button
                      color="error"
                      onClick={() => handleRefund(purchase)}
                      size="small"
                      variant="outlined"
                    >
                      {tPrepaid("tickets.refund.action")}
                    </Button>
                  </ActionsStack>
                )}
              </DetailsStack>
            </CustomizedAccordions>
          );
        })}
        {purchases.some(({ issuedAt }) => issuedAt) && (
          <Typography color="textSecondary" variant="body2">
            {tPrepaid("tickets.refund.rule")}
            {tPrepaid("purchase.notice.refundLimit")}
          </Typography>
        )}
        <ActionsStack direction="row">
          <Button href="/prepaid" size="small" variant="outlined">
            {tPrepaid("viewPlans")}
          </Button>
          {isUsable && (
            <Button
              href={`/order/${ORDER_MODE.Pickup}`}
              size="small"
              variant="contained"
            >
              {tPrepaid("tickets.use")}
            </Button>
          )}
        </ActionsStack>
      </StyledCardContent>
    </FormCard>
  );
};

export default PrepaidTickets;
