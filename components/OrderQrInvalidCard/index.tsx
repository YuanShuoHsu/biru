"use client";

import { useTranslations } from "next-intl";

import { ORDER_MODE } from "@/constants/orderMode";

import { LocalMall, QrCodeScanner } from "@mui/icons-material";
import { Button, Card, CardContent, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";

const StyledCardContent = styled(CardContent)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: theme.spacing(2),
  textAlign: "center",
}));

interface OrderQrInvalidCardProps {
  organizationSlug: OrganizationResponse["slug"];
}

const OrderQrInvalidCard = ({ organizationSlug }: OrderQrInvalidCardProps) => {
  const tOrder = useTranslations("order");

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <QrCodeScanner color="primary" fontSize="large" />
        <Typography component="h1" variant="h6">
          {tOrder("qrInvalid.title")}
        </Typography>
        <Typography color="textSecondary" variant="body2">
          {tOrder("qrInvalid.description")}
        </Typography>
        <Button
          href={`/order/${ORDER_MODE.Pickup}/${organizationSlug}`}
          startIcon={<LocalMall />}
          variant="outlined"
        >
          {tOrder("qrInvalid.pickup")}
        </Button>
      </StyledCardContent>
    </Card>
  );
};

export default OrderQrInvalidCard;
