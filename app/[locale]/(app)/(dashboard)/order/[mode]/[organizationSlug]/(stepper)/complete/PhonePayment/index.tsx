"use client";

import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";

import { Stack, Typography } from "@mui/material";
import { styled, useTheme } from "@mui/material/styles";

import type { RouteParams } from "@/types/routeParams";

const QR_CODE_SIZE = 240;

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
}));

interface PhonePaymentProps {
  accessToken: string | null;
  orderId: string;
}

const PhonePayment = ({ accessToken, orderId }: PhonePaymentProps) => {
  const locale = useLocale();

  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();

  const theme = useTheme();

  const tTablet = useTranslations("tablet");

  const searchParams = new URLSearchParams({ orderId, pay: "1" });
  if (accessToken) searchParams.set("accessToken", accessToken);

  return (
    <StyledStack>
      <Typography align="center" variant="body2">
        {tTablet("complete.phonePayment.scan")}
      </Typography>
      {/* https://github.com/zpao/qrcode.react/tree/v4.2.0#qrcodesvg */}
      <QRCodeSVG
        bgColor={theme.palette.common.white}
        fgColor={theme.palette.common.black}
        marginSize={4}
        size={QR_CODE_SIZE}
        title={tTablet("complete.phonePayment.qrCode")}
        value={`${process.env.NEXT_PUBLIC_NEXT_URL}/${locale}/order/${mode}/${organizationSlug}/complete?${searchParams}`}
      />
    </StyledStack>
  );
};

export default PhonePayment;
