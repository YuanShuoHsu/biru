"use client";

import { useTranslations } from "next-intl";

import { StyledCardContent } from "@/components/FormCard";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useOrderModeLabel } from "@/hooks/useOrderModeLabel";

import { Alert, Card, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrderReceiptResponse } from "@/types/orders";

const CenterCardContent = styled(StyledCardContent)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(3),
  textAlign: "center",
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

interface TabletOrderNumberProps {
  order: OrderReceiptResponse;
}

const TabletOrderNumber = ({ order }: TabletOrderNumberProps) => {
  const formatMoney = useFormatMoney();
  const getOrderModeLabel = useOrderModeLabel();

  const tOrder = useTranslations("order");
  const tTablet = useTranslations("tablet");

  const isCashDue = order.orderStatus === "OrderPaymentDue";
  const isStaffCash = isCashDue && order.cashCollector === "staff";
  const step = isStaffCash ? "staffCash" : isCashDue ? "cash" : "paid";

  return (
    <Card variant="outlined">
      <CenterCardContent>
        <Stack>
          <BoldTypography gutterBottom variant="h4">
            {tTablet(`complete.${step}.title`)}
          </BoldTypography>
          <Typography color="textSecondary" variant="body1">
            {tTablet(`complete.${step}.subtitle`)}
          </Typography>
        </Stack>
        {isCashDue && (
          <Stack>
            {!isStaffCash && (
              <>
                <Typography color="textSecondary" variant="body2">
                  {tOrder("complete.transaction.orderNo")}
                </Typography>
                <BoldTypography variant="h3">
                  {order.confirmationNumber || order.orderNumber}
                </BoldTypography>
              </>
            )}
            <Typography variant="h5">
              {formatMoney(Number(order.total), order.items[0]?.priceCurrency)}
            </Typography>
          </Stack>
        )}
        <Stack>
          <Typography color="textSecondary" variant="body2">
            {tOrder("complete.pickupNumber")}
          </Typography>
          <BoldTypography color="primary" variant="h1">
            {order.orderNumber}
          </BoldTypography>
          <Typography variant="h6">
            {getOrderModeLabel(order.mode, order.tableNumber)}
          </Typography>
        </Stack>
        <Typography variant="body1">{tTablet("complete.board")}</Typography>
        {order.customerProvidedCup && (
          <Alert severity="info">{tOrder("ownCupNotice")}</Alert>
        )}
      </CenterCardContent>
    </Card>
  );
};

export default TabletOrderNumber;
