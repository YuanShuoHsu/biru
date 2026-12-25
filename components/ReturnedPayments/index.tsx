"use client";

import { useTranslations } from "next-intl";

import { Alert, AlertTitle, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import type { ReturnedPayment } from "@/types/orders";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

interface ReturnedPaymentsProps {
  currency: string | null | undefined;
  payments: ReturnedPayment[];
}

const ReturnedPayments = ({ currency, payments }: ReturnedPaymentsProps) => {
  const formatMoney = useFormatMoney();

  const tOrder = useTranslations("order");

  return (
    <StyledStack>
      {payments.map(({ amount, reason, refundedAt }, index) => {
        const kind = refundedAt ? "refunded" : "refunding";

        return (
          <Alert key={index} severity={refundedAt ? "success" : "info"}>
            <AlertTitle>
              {tOrder(`complete.returnedPayment.${kind}`, {
                amount: formatMoney(Number(amount), currency),
              })}
            </AlertTitle>
            <div>{tOrder(`complete.returnedPayment.reason.${reason}`)}</div>
            <div>{tOrder(`complete.returnedPayment.hint.${kind}`)}</div>
          </Alert>
        );
      })}
    </StyledStack>
  );
};

export default ReturnedPayments;
