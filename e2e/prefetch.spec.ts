import { expect, test } from "@playwright/test";

import { STORE } from "./fixtures";

for (const path of ["", `/order-board/${STORE.slug}`, "/waitlist-board"])
  test(`does not keep prefetching the same link on "/zh-TW${path}"`, async ({
    page,
  }) => {
    const counts = new Map<string, number>();
    page.on("request", (request) => {
      const url = request.url();
      if (url.includes("_rsc=")) counts.set(url, (counts.get(url) ?? 0) + 1);
    });

    await page.goto(`/zh-TW${path}`);
    await expect.poll(() => counts.size).toBeGreaterThan(10);
    await page.waitForTimeout(2_000);

    expect(Math.max(...counts.values())).toBeLessThanOrEqual(2);
  });
