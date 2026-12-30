import type { components } from "@/types/api";

export type CheckBarcodeEcpayDto =
  components["schemas"]["CheckBarcodeEcpayDto"];

export type CheckBarcodeEcpayResponse =
  components["schemas"]["CheckBarcodeEcpayResponseDto"];

export type CheckoutEcpayDto = components["schemas"]["CheckoutEcpayDto"];

export type CheckoutEcpayResponse =
  components["schemas"]["CheckoutEcpayResponseDto"];

export type EcpayLanguage = components["schemas"]["BaseEcpayLanguage"];

export type CreateEmbeddedPaymentEcpayDto =
  components["schemas"]["CreateEmbeddedPaymentEcpayDto"];

export type CreateEmbeddedPaymentEcpayResponse =
  components["schemas"]["CreateEmbeddedPaymentEcpayResponseDto"];

export type CreateEmbeddedTokenEcpayDto =
  components["schemas"]["CreateEmbeddedTokenEcpayDto"];

export type CreateEmbeddedTokenEcpayResponse =
  components["schemas"]["CreateEmbeddedTokenEcpayResponseDto"];

export type EmbeddedServerType = components["schemas"]["EmbeddedServerType"];

// https://github.com/ECPay/ECPayPaymentGatewayKit_Web
export interface EcpaySdk {
  Language: { enUS: string; zhTW: string };
  // https://developers.ecpay.com.tw/8998/
  initialize: (
    serverType: EmbeddedServerType,
    isLoading: 0 | 1,
    callback: (errMsg?: string | null) => void,
  ) => void;
  // https://developers.ecpay.com.tw/9003/
  createPayment: (
    token: string,
    language: string,
    callback: (errMsg?: string | null) => void,
    version: "V2",
  ) => void;
  // https://developers.ecpay.com.tw/9008/
  getPayToken: (
    callback: (
      paymentInfo: { PayToken: string } | null,
      errMsg?: string | null,
    ) => void,
  ) => void;
}

// https://developers.ecpay.com.tw/9018/
export type GetApplePayResultData = (
  resultData: { RtnCode: number; RtnMsg: string } | null,
  errMsg?: string | null,
) => void;

declare global {
  interface Window {
    ApplePaySession?: unknown;
    ECPay: EcpaySdk;
    getApplePayResultData: GetApplePayResultData;
  }
}
