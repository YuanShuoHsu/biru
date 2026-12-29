import type { Page } from "@playwright/test";

import { API_URL } from "./fixtures";

export const ECPAY_STAGE_URL = "https://payment-stage.ecpay.com.tw/";

// https://developers.ecpay.com.tw/8989/
export const mockEmbeddedPayment = async (page: Page) => {
  const attempts = { count: 0 };

  await page.route(
    /\/api\/organizations\/[^/]+\/orders(\/|\?|$)/,
    async (route) => {
      const response = await route.fetch();
      const body = await response.json().catch(() => null);

      await (body?.orderStatus
        ? route.fulfill({
            json: { ...body, paymentIntegration: "embedded" },
            response,
          })
        : route.fulfill({ response }));
    },
  );
  await page.route("https://ecpg-stage.ecpay.com.tw/**", (route) =>
    route.fulfill({
      body: `window.ECPay = {
        Language: { enUS: "en-US", zhTW: "zh-TW" },
        initialize: (serverType, isLoading, callback) => callback(null),
        createPayment: (token, language, callback) => {
          document.getElementById("ECPayPayment").textContent = [token, language].join(" ");
          callback(null);
        },
        getPayToken: (callback) =>
          window.applePayResult
            ? window.getApplePayResultData(...window.applePayResult)
            : callback({ PayToken: "pay-token" }, null),
      };`,
      contentType: "text/javascript",
    }),
  );
  await page.route(`${API_URL}/api/ecpay/embedded/token`, (route) => {
    attempts.count += 1;

    return route.fulfill({
      json: {
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        merchantTradeNo: `PAY${attempts.count}`,
        serverType: "Stage",
        token: `token-${attempts.count}`,
      },
      status: 201,
    });
  });
  await page.route(`${ECPAY_STAGE_URL}**`, (route) =>
    route.fulfill({ body: "", contentType: "text/html" }),
  );

  return attempts;
};
