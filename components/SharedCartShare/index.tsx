"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { QRCodeSVG } from "qrcode.react";

import { API_ORDER_MODE, ORDER_MODE } from "@/constants/orderMode";
import { SHARED_CART_CODE_PARAM } from "@/constants/sharedCarts";

import { joinedSharedCartOf, useSharedCartData } from "@/hooks/useSharedCart";

import { ContentCopy } from "@mui/icons-material";
import {
  Button,
  DialogContentText,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled, useTheme } from "@mui/material/styles";

import type { RouteParams } from "@/types/routeParams";

import { getHref } from "@/utils/href";
import { getSiteMeta } from "@/utils/siteMeta";

const QR_CODE_SIZE = 192;

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
}));

const SharedCartShare = () => {
  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();

  const { data } = useSharedCartData();

  const theme = useTheme();

  const { enqueueSnackbar } = useSnackbar();

  const tOrder = useTranslations("order");

  const sharedCart = joinedSharedCartOf(data);
  if (!sharedCart?.code) return null;

  const { code } = sharedCart;
  const codeHeading = (
    <Typography variant="h5">
      {tOrder("sharedCart.code.current", { code })}
    </Typography>
  );

  if (sharedCart.mode !== API_ORDER_MODE[ORDER_MODE.Pickup])
    return (
      <StyledStack>
        {codeHeading}
        <DialogContentText>
          {tOrder("sharedCart.share.qrRequired")}
        </DialogContentText>
      </StyledStack>
    );

  const link = getHref(
    `${getSiteMeta().siteUrl}/order/${ORDER_MODE.Pickup}/${organizationSlug}`,
    { [SHARED_CART_CODE_PARAM]: code },
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);

      enqueueSnackbar(tOrder("sharedCart.share.copied"), {
        variant: "success",
      });
    } catch {
      enqueueSnackbar(tOrder("complete.copyFailed"), { variant: "error" });
    }
  };

  return (
    <StyledStack>
      {codeHeading}
      <DialogContentText>
        {tOrder("sharedCart.share.description")}
      </DialogContentText>
      {/* https://github.com/zpao/qrcode.react/tree/v4.2.0#qrcodesvg */}
      <QRCodeSVG
        bgColor={theme.palette.common.white}
        fgColor={theme.palette.common.black}
        marginSize={4}
        size={QR_CODE_SIZE}
        title={tOrder("sharedCart.share.qrCodeTitle")}
        value={link}
      />
      <TextField
        fullWidth
        label={tOrder("sharedCart.share.link")}
        slotProps={{ input: { readOnly: true } }}
        value={link}
      />
      <Button
        onClick={handleCopy}
        startIcon={<ContentCopy />}
        variant="outlined"
      >
        {tOrder("sharedCart.share.copy")}
      </Button>
    </StyledStack>
  );
};

export default SharedCartShare;
