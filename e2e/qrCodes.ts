import {
  BarcodeDetector,
  ZXING_WASM_VERSION,
  prepareZXingModule,
} from "barcode-detector/ponyfill";
import { readFile } from "node:fs/promises";

// Node 沒有 DOMRectReadOnly，解碼套件回傳位置時會用到
export const readQrCode = async (image: Buffer) => {
  Object.assign(globalThis, { DOMRectReadOnly: class {} });
  prepareZXingModule({
    overrides: {
      wasmBinary: new Uint8Array(
        await readFile(`public/zxing/${ZXING_WASM_VERSION}/zxing_reader.wasm`),
      ).buffer,
    },
  });
  const [code] = await new BarcodeDetector({ formats: ["qr_code"] }).detect(
    new Blob([new Uint8Array(image)]),
  );

  return code.rawValue;
};
