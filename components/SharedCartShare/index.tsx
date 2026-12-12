"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { QRCodeSVG } from "qrcode.react";

import { SHARED_CART_CODE_PARAM } from "@/constants/sharedCarts";

import { joinedSharedCartOf, useSharedCartData } from "@/hooks/useSharedCart";

import { ContentCopy } from "@mui/icons-material";
import { Button, DialogContentText, Stack, TextField } from "@mui/material";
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
  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();

  const { data } = useSharedCartData();

  const theme = useTheme();

  const { enqueueSnackbar } = useSnackbar();

  const tOrder = useTranslations("order");

  const code = joinedSharedCartOf(data)?.code;
  if (!code) return null;

  const link = getHref(
    `${getSiteMeta().siteUrl}/order/${mode}/${organizationSlug}`,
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
      <DialogContentText>
        {tOrder("sharedCart.share.description", { code })}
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
