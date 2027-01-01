"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Alert, DialogContentText, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  MyPrepaidPurchase,
  PrepaidRefundPreview,
} from "@/types/prepaidPlans";

import { localize } from "@/utils/locale";
import { isTicketUsable } from "@/utils/prepaidTickets";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const RowStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  justifyContent: "space-between",
}));

const ValueTypography = styled(Typography)({
  flexShrink: 0,
  fontWeight: "bold",
});

interface RefundConfirmationProps {
  preview: PrepaidRefundPreview;
  purchase: MyPrepaidPurchase;
  setNumbers: number[];
}

const RefundConfirmation = ({
  preview: { amount, currency, quantity, voidedGiftQuantity },
  purchase: { planName, tickets },
  setNumbers,
}: RefundConfirmationProps) => {
  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const tPrepaid = useTranslations("prepaid");

  const name = localize(planName, locale);
  const listSets = (numbers: number[]) =>
    format.list(numbers.map(String), { type: "conjunction" });
  const otherSets = setNumbers.length
    ? [
        ...new Set(
          tickets.filter(isTicketUsable).map(({ setNumber }) => setNumber),
        ),
      ].filter((setNumber) => !setNumbers.includes(setNumber))
    : [];

  const rows = [
    {
      color: "error",
      label: tPrepaid("tickets.refund.toCard"),
      value: formatMoney(amount, currency),
    },
    quantity > 0 && {
      label: tPrepaid("tickets.refund.paid"),
      value: tPrepaid("tickets.refund.quantity", { count: quantity }),
    },
    voidedGiftQuantity > 0 && {
      label: tPrepaid("tickets.refund.gift"),
      value: tPrepaid("tickets.refund.quantity", { count: voidedGiftQuantity }),
    },
    otherSets.length > 0 && {
      label: tPrepaid("tickets.refund.otherSets", {
        sets: listSets(otherSets),
      }),
      value: tPrepaid("tickets.refund.unaffected"),
    },
  ].filter((row) => !!row);

  return (
    <StyledStack>
      <DialogContentText>
        {setNumbers.length
          ? tPrepaid.rich("tickets.refund.confirmSets", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
              sets: listSets(setNumbers),
            })
          : tPrepaid("tickets.refund.confirmAll", { name })}
      </DialogContentText>
      <Alert severity="warning">
        {tPrepaid("tickets.refund.irreversible")}
      </Alert>
      <Stack>
        {rows.map(({ color, label, value }) => (
          <RowStack direction="row" key={label}>
            <Typography variant="body2">{label}</Typography>
            <ValueTypography color={color} variant="body2">
              {value}
            </ValueTypography>
          </RowStack>
        ))}
      </Stack>
      <Typography color="textSecondary" variant="body2">
        {tPrepaid("tickets.refund.arrival")}
        {tPrepaid("tickets.refund.invoice")}
      </Typography>
    </StyledStack>
  );
};

export default RefundConfirmation;
