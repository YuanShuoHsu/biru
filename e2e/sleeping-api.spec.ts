import { expect, test } from "@playwright/test";

import { MENU_PATH, STORE } from "./fixtures";

const SLEEPING_API_URL = "http://localhost:3004";

// next dev 不會預先產生頁面
test.skip(!process.env.CI, "needs a production build");

for (const [path, ...contents] of [
  // 有營業中的門市才有點餐連結，還沒開幕時是註冊
  ["/zh-TW", 'href="/zh-TW/order/pickup"', STORE.slug],
  ["/zh-TW/company/about", STORE.slug],
  ["/zh-TW/prepaid", "</header>"],
  ["/sitemap.xml", MENU_PATH],
])
  test(`serves the last known ${path} while the api is asleep`, async () => {
    const response = await fetch(`${SLEEPING_API_URL}${path}`, {
      signal: AbortSignal.timeout(20_000),
    });
    expect(response.status).toBe(200);

    // 登入狀態也在等後端，回應不會結束，讀到內容就停
    const reader = response
      .body!.pipeThrough(new TextDecoderStream())
      .getReader();
    let html = "";
    while (!contents.every((content) => html.includes(content))) {
      const { done, value } = await reader.read();
      if (done) break;
      html += value;
    }
    for (const content of contents) expect(html).toContain(content);
  });
