// https://developers.ecpay.com.tw/8989/

import type { EmbeddedServerType } from "@/types/ecpay";

export const ECPAY_SDK_DEPENDENCIES = [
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

export const ECPAY_SDK_URLS: Record<EmbeddedServerType, string> = {
  Prod: "https://ecpg.ecpay.com.tw/Scripts/sdk-1.0.0.js?t=20210121100116",
  Stage:
    "https://ecpg-stage.ecpay.com.tw/Scripts/sdk-1.0.0.js?t=20210121100116",
};
