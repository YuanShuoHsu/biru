// https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia

"use client";

import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { Alert, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { getErrorMessage } from "@/utils/errors";
import { createQrCodeDetector } from "@/utils/qrCodeDetector";

const DETECT_INTERVAL_MS = 200;
const MEMBER_BARCODE_PATTERN = /^[\w-]+\.\d+\.[\w-]+\.[\w-]+$/;

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const MirroredVideo = styled("video")(({ theme }) => ({
  width: "100%",
  aspectRatio: "4 / 3",
  borderRadius: theme.shape.borderRadius,
  backgroundColor: theme.palette.common.black,
  objectFit: "cover",
  transform: "scaleX(-1)",
}));

interface MemberBarcodeScannerProps {
  onScan: (token: string) => Promise<void>;
}

const MemberBarcodeScanner = ({ onScan }: MemberBarcodeScannerProps) => {
  const [isCameraUnavailable, setIsCameraUnavailable] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);

  const tOrder = useTranslations("order");

  const handleScan = useEffectEvent(async (token: string) => {
    try {
      await onScan(token);
      setScanError(null);
    } catch (error) {
      setScanError(getErrorMessage(error));
    }
  });

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let active = true;
    let stream: MediaStream | undefined;
    let timeout: ReturnType<typeof setTimeout>;

    const scan = async () => {
      const [camera, detector] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } }),
        createQrCodeDetector(),
      ]);
      stream = camera;
      if (!active) return stopCamera();

      video.srcObject = camera;
      await video.play();

      let lastToken: string | undefined;

      const detectNext = async () => {
        const codes =
          video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
            ? await detector.detect(video)
            : [];
        const token = codes.find(({ rawValue }) =>
          MEMBER_BARCODE_PATTERN.test(rawValue),
        )?.rawValue;

        if (active && token && token !== lastToken) {
          lastToken = token;
          await handleScan(token);
        }
        if (active)
          timeout = setTimeout(() => {
            detectNext().catch(handleFailure);
          }, DETECT_INTERVAL_MS);
      };

      await detectNext();
    };

    const stopCamera = () =>
      stream?.getTracks().forEach((track) => track.stop());

    const handleFailure = () => {
      stopCamera();
      if (active) setIsCameraUnavailable(true);
    };

    scan().catch(handleFailure);

    return () => {
      active = false;
      clearTimeout(timeout);
      stopCamera();
    };
  }, []);

  if (isCameraUnavailable)
    return (
      <Alert severity="error">
        {tOrder("checkout.tabletMember.cameraUnavailable")}
      </Alert>
    );

  return (
    <StyledStack>
      <Typography variant="body2">
        {tOrder("checkout.tabletMember.scanHint")}
      </Typography>
      <MirroredVideo
        aria-label={tOrder("checkout.tabletMember.camera")}
        muted
        playsInline
        ref={videoRef}
      />
      {scanError && <Alert severity="error">{scanError}</Alert>}
    </StyledStack>
  );
};

export default MemberBarcodeScanner;
