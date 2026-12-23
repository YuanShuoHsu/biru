"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useState } from "react";

import ErrorAlert from "@/components/ErrorAlert";
import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { useMemberBarcode } from "@/hooks/useMemberBarcode";
import { useWakeLock } from "@/hooks/useWakeLock";

import { Refresh } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  DialogContentText,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

const QR_CODE_SIZE = 240;

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const QrCodeBox = styled(Box)({
  width: QR_CODE_SIZE,
  height: QR_CODE_SIZE,
  display: "flex",
  alignItems: "center",
  alignSelf: "center",
  justifyContent: "center",
});

const QrCodeImage = styled("img")(({ theme }) => ({
  width: "100%",
  height: "100%",
  borderRadius: theme.shape.borderRadius,
}));

const CountdownStack = styled(Stack)(({ theme }) => ({
  width: QR_CODE_SIZE,
  alignSelf: "center",
  gap: theme.spacing(1),
}));

const StyledLinearProgress = styled(LinearProgress)(({ theme }) => ({
  height: theme.spacing(1),
  borderRadius: theme.shape.borderRadius,
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
  justifyContent: "center",
}));

const MemberBarcode = () => {
  const [resetting, setResetting] = useState(false);

  const {
    barcode,
    dismissUsage,
    error,
    isRenewing,
    isUsable,
    remainingMs,
    renew,
    reset,
    usage,
  } = useMemberBarcode();

  const { setDialog } = useDialogStore((state) => state);

  const { enqueueSnackbar } = useSnackbar();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");

  useWakeLock();

  const handleResetConfirm = async () => {
    setResetting(true);

    try {
      await reset();
      enqueueSnackbar(tAuth("memberBarcode.reset.success"), {
        variant: "success",
      });
    } catch (error) {
      if (error instanceof Error)
        enqueueSnackbar(error.message, { variant: "error" });
    } finally {
      setResetting(false);
    }
  };

  const handleResetDialog = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tAuth("memberBarcode.reset.confirmContentText")}
        </DialogContentText>
      ),
      onConfirm: handleResetConfirm,
      open: true,
      title: tAuth("memberBarcode.reset.label"),
    });

  return (
    <FormCard>
      <StyledCardHeader
        subheader={tAuth("memberBarcode.description")}
        title={
          <BoldTypography color="primary" variant="h6">
            {tAuth("memberBarcode.label")}
          </BoldTypography>
        }
      />
      <StyledCardContent>
        {usage && (
          <Alert onClose={dismissUsage} severity="success">
            {tAuth("memberBarcode.used", {
              organization: usage.organizationName,
            })}
          </Alert>
        )}
        {error && !isUsable ? (
          <ErrorAlert onRetry={renew} />
        ) : (
          <>
            <QrCodeBox>
              {barcode && isUsable ? (
                <QrCodeImage
                  alt={tAuth("memberBarcode.qrCode")}
                  src={`data:image/svg+xml,${encodeURIComponent(barcode.qrSvg)}`}
                />
              ) : (
                <CircularProgress aria-label={tCommon("loading")} />
              )}
            </QrCodeBox>
            <CountdownStack>
              <StyledLinearProgress
                aria-label={tAuth("memberBarcode.remaining")}
                value={barcode ? (remainingMs / barcode.durationMs) * 100 : 0}
                variant="determinate"
              />
              <Typography align="center" color="textSecondary" variant="body2">
                {tAuth("memberBarcode.countdown", {
                  seconds: Math.ceil(remainingMs / 1000),
                })}
              </Typography>
            </CountdownStack>
          </>
        )}
        <ActionsStack direction="row">
          <Button
            loading={isRenewing}
            onClick={renew}
            startIcon={<Refresh />}
            variant="contained"
          >
            {tAuth("memberBarcode.refresh")}
          </Button>
          <Button
            color="error"
            loading={resetting}
            onClick={handleResetDialog}
            variant="outlined"
          >
            {tAuth("memberBarcode.reset.label")}
          </Button>
        </ActionsStack>
        <Typography color="textSecondary" variant="body2">
          {tAuth("memberBarcode.security")}
        </Typography>
      </StyledCardContent>
    </FormCard>
  );
};

export default MemberBarcode;
