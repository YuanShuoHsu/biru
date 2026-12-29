// https://developers.ecpay.com.tw/8989/
// https://nextjs.org/docs/app/api-reference/components/script#onready

"use client";

import { useLocale, useTranslations } from "next-intl";
import Script from "next/script";
import { useSnackbar } from "notistack";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import useSWRImmutable from "swr/immutable";

import { LocaleEnum } from "@/enums/Locale";

import {
  Alert,
  Button,
  CircularProgress,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { styled, useTheme } from "@mui/material/styles";

import { useTablet } from "@/providers/tablet-provider";

import type {
  CreateEmbeddedPaymentEcpayDto,
  CreateEmbeddedPaymentEcpayResponse,
  CreateEmbeddedTokenEcpayDto,
  CreateEmbeddedTokenEcpayResponse,
  EmbeddedServerType,
  GetApplePayResultData,
} from "@/types/ecpay";
import type { OrderReceiptResponse } from "@/types/orders";

import { getErrorMessage } from "@/utils/errors";
import { type FetchError, sendRequest } from "@/utils/fetcher";

const SDK_DEPENDENCIES = [
  {
    integrity:
      "sha384-ZvpUoO/+PpLXR1lu4jmpXWu80pZlYUAfxl5NsBMWOEPSjUn/6Z/hRTt8+pR6L4N2",
    src: "https://code.jquery.com/jquery-3.5.1.min.js",
  },
  {
    integrity:
      "sha384-sgzMi6V7PVuBrH3D+OTG6gR4GjgQCsSSUYFcGoGCNr5ks7Sr3WrS+zNv5H33fTY5",
    src: "https://cdn.jsdelivr.net/npm/node-forge@0.7.0/dist/forge.min.js",
  },
];

const SDK_URLS: Record<EmbeddedServerType, string> = {
  Prod: "https://ecpg.ecpay.com.tw/Scripts/sdk-1.0.0.js?t=20210121100116",
  Stage:
    "https://ecpg-stage.ecpay.com.tw/Scripts/sdk-1.0.0.js?t=20210121100116",
};

const QR_CODE_SIZE = 240;

const FormStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
}));

const getPayToken = () =>
  new Promise<string>((resolve, reject) => {
    window.ECPay.getPayToken((paymentInfo, errMsg) => {
      if (paymentInfo?.PayToken && !errMsg) resolve(paymentInfo.PayToken);
      else reject(new Error(errMsg ?? undefined));
    });
  });

const APPLE_PAY_CANCELLED = "Cancel";

// Apple 要求在點擊當下叫出付款畫面，呼叫前不能先 await
const payWithApplePay = () =>
  new Promise<{
    errMsg?: string | null;
    result: Parameters<GetApplePayResultData>[0];
  }>((resolve, reject) => {
    window.getApplePayResultData = (result, errMsg) =>
      resolve({ errMsg, result });
    window.ECPay.getPayToken((_, errMsg) =>
      reject(new Error(errMsg ?? undefined)),
    );
  });

interface EmbeddedPaymentProps {
  accessToken: string | null;
  attemptId: string;
  onClose: () => void;
  onOrderChange: () => void;
  orderId: string;
  paymentMethod: OrderReceiptResponse["paymentMethod"];
}

const EmbeddedPayment = ({
  accessToken,
  attemptId,
  onClose,
  onOrderChange,
  orderId,
  paymentMethod,
}: EmbeddedPaymentProps) => {
  const [isLoadFailed, setIsLoadFailed] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [loadedCount, setLoadedCount] = useState(0);
  const [twqr, setTwqr] =
    useState<CreateEmbeddedPaymentEcpayResponse["twqr"]>(null);

  const locale = useLocale();

  const { enqueueSnackbar } = useSnackbar();

  const theme = useTheme();
  const tablet = useTablet();
  const isTouch = useMediaQuery("(pointer: coarse)", { noSsr: true });

  const tOrder = useTranslations("order");

  const { data: token, error } = useSWRImmutable<
    CreateEmbeddedTokenEcpayResponse,
    FetchError
  >(
    ["/api/ecpay/embedded/token", orderId, attemptId],
    ([url]: [string]) => {
      const returnUrl = new URL(window.location.href);
      returnUrl.searchParams.delete("pay");

      return sendRequest<
        CreateEmbeddedTokenEcpayResponse,
        CreateEmbeddedTokenEcpayDto
      >()(url, {
        arg: {
          accessToken: accessToken ?? undefined,
          orderId,
          returnUrl: returnUrl.toString(),
          TradeDesc: tOrder("checkout.tradeDesc"),
        },
      });
    },
    {
      onError: ({ info }) => {
        if (info?.code === "orderAlreadyPaid") onOrderChange();
      },
      shouldRetryOnError: false,
    },
  );

  const scripts = token
    ? [...SDK_DEPENDENCIES, { src: SDK_URLS[token.serverType] }]
    : [];
  const isSdkLoaded = !!token && loadedCount === scripts.length;

  useEffect(() => {
    if (!isSdkLoaded) return;

    let isActive = true;

    const { ECPay } = window;
    const run = (step: () => void) => {
      try {
        step();
      } catch {
        setIsLoadFailed(true);
      }
    };
    const next = (step: () => void) => (errMsg?: string | null) => {
      if (!isActive) return;

      if (errMsg) setIsLoadFailed(true);
      else run(step);
    };

    run(() =>
      ECPay.initialize(
        token.serverType,
        0,
        next(() =>
          ECPay.createPayment(
            token.token,
            locale === LocaleEnum.ZhTW
              ? ECPay.Language.zhTW
              : ECPay.Language.enUS,
            next(() => setIsReady(true)),
            "V2",
          ),
        ),
      ),
    );

    return () => {
      isActive = false;
    };
  }, [isSdkLoaded, locale, token]);

  const handleApplePay = async () => {
    // 不支援時 SDK 不會回呼，付款鈕會一直轉
    if (!window.ApplePaySession) {
      enqueueSnackbar(tOrder("complete.embeddedPayment.applePayUnsupported"), {
        variant: "error",
      });

      return;
    }

    setIsPaying(true);

    try {
      const { errMsg, result } = await payWithApplePay();

      if (!result && errMsg === APPLE_PAY_CANCELLED) {
        setIsPaying(false);

        return;
      }

      // 沒有結果時綠界可能已扣款，不能讓顧客馬上重付
      if (!result || result.RtnCode === 1) setIsSubmitted(true);
      else {
        enqueueSnackbar(
          result.RtnMsg || tOrder("complete.embeddedPayment.invalid"),
          { variant: "error" },
        );
        onClose();
      }
    } catch (applePayError) {
      enqueueSnackbar(
        getErrorMessage(applePayError) ||
          tOrder("complete.embeddedPayment.invalid"),
        { variant: "error" },
      );
      setIsPaying(false);

      return;
    }

    onOrderChange();
  };

  const handlePay = async () => {
    if (!token) return;

    setIsPaying(true);

    let payToken: string;
    try {
      payToken = await getPayToken();
    } catch (payTokenError) {
      enqueueSnackbar(
        getErrorMessage(payTokenError) ||
          tOrder("complete.embeddedPayment.invalid"),
        { variant: "error" },
      );
      setIsPaying(false);

      return;
    }

    try {
      const payment = await sendRequest<
        CreateEmbeddedPaymentEcpayResponse,
        CreateEmbeddedPaymentEcpayDto
      >()("/api/ecpay/embedded/payment", {
        arg: {
          accessToken: accessToken ?? undefined,
          merchantTradeNo: token.merchantTradeNo,
          payToken,
        },
      });

      const redirectUrl = payment.threeDUrl || payment.unionPayUrl;
      if (redirectUrl) {
        window.location.assign(redirectUrl);

        return;
      }

      if (payment.twqr) setTwqr(payment.twqr);
      else setIsSubmitted(true);
    } catch (paymentError) {
      const { status } = paymentError as FetchError;

      // 逾時或斷線時綠界可能已扣款，不能讓顧客馬上重付
      if (!status || status >= 500) setIsSubmitted(true);
      else {
        enqueueSnackbar(getErrorMessage(paymentError), { variant: "error" });
        onClose();
      }
    }

    onOrderChange();
  };

  if (twqr)
    return (
      <StyledStack>
        <Typography align="center" variant="body2">
          {tOrder("complete.embeddedPayment.scan")}
        </Typography>
        {/* https://github.com/zpao/qrcode.react/tree/v4.2.0#qrcodesvg */}
        <QRCodeSVG
          bgColor={theme.palette.common.white}
          fgColor={theme.palette.common.black}
          marginSize={4}
          size={QR_CODE_SIZE}
          title={tOrder("checkout.payment.TWQR")}
          value={twqr.qrCode}
        />
        {isTouch && !tablet && twqr.redirectUrl && (
          <Button href={twqr.redirectUrl} variant="contained">
            {tOrder("complete.embeddedPayment.openApp")}
          </Button>
        )}
        <Button onClick={onClose} variant="outlined">
          {tOrder("complete.pending.retry")}
        </Button>
      </StyledStack>
    );

  if (isSubmitted)
    return (
      <Alert severity="info">
        {tOrder("complete.embeddedPayment.submitted")}
      </Alert>
    );

  if (error)
    return (
      <Alert
        action={
          <Button color="inherit" onClick={onClose} size="small">
            {tOrder("complete.embeddedPayment.close")}
          </Button>
        }
        severity="error"
      >
        {getErrorMessage(error)}
      </Alert>
    );

  // next/script 載入失敗後不會再載入同一個網址，只能重新整理
  if (isLoadFailed)
    return (
      <Alert
        action={
          <Button
            color="inherit"
            onClick={() => window.location.reload()}
            size="small"
          >
            {tOrder("complete.embeddedPayment.reload")}
          </Button>
        }
        severity="error"
      >
        {tOrder("complete.embeddedPayment.loadFailed")}
      </Alert>
    );

  return (
    <FormStack>
      <div id="ECPayPayment" />
      {scripts.slice(0, loadedCount + 1).map((script, index) => (
        <Script
          {...("integrity" in script && { crossOrigin: "anonymous" })}
          {...script}
          key={script.src}
          onError={() => setIsLoadFailed(true)}
          onReady={() => setLoadedCount((count) => Math.max(count, index + 1))}
        />
      ))}
      {isReady ? (
        <Button
          loading={isPaying}
          onClick={paymentMethod === "ApplePay" ? handleApplePay : handlePay}
          variant="contained"
        >
          {tOrder("complete.embeddedPayment.pay")}
        </Button>
      ) : (
        <StyledStack>
          <CircularProgress
            aria-label={tOrder("complete.embeddedPayment.loading")}
          />
        </StyledStack>
      )}
    </FormStack>
  );
};

export default EmbeddedPayment;
