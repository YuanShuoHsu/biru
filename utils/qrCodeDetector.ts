// https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API
// https://github.com/Sec-ant/barcode-detector#preparezxingmodule

import type { BarcodeDetector } from "barcode-detector/ponyfill";

const QR_CODE_FORMATS = ["qr_code" as const];

export type QrCodeDetector = Pick<BarcodeDetector, "detect">;

const findNativeDetector = async (): Promise<QrCodeDetector | null> => {
  const NativeDetector = (
    globalThis as { BarcodeDetector?: typeof BarcodeDetector }
  ).BarcodeDetector;
  const formats = await NativeDetector?.getSupportedFormats();

  return NativeDetector && formats?.includes("qr_code")
    ? new NativeDetector({ formats: QR_CODE_FORMATS })
    : null;
};

export const createQrCodeDetector = async (): Promise<QrCodeDetector> => {
  const nativeDetector = await findNativeDetector();
  if (nativeDetector) return nativeDetector;

  const { BarcodeDetector, prepareZXingModule, ZXING_WASM_VERSION } =
    await import("barcode-detector/ponyfill");
  // 升級 barcode-detector 時，要把新版 zxing-wasm 的 zxing_reader.wasm 放進 public/zxing/<版本>
  prepareZXingModule({
    overrides: {
      locateFile: (path: string) => `/zxing/${ZXING_WASM_VERSION}/${path}`,
    },
  });

  return new BarcodeDetector({ formats: QR_CODE_FORMATS });
};
