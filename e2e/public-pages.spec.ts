import { type Page, expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import common from "../messages/zh-TW/common.json";
import company from "../messages/zh-TW/company.json";
import home from "../messages/zh-TW/home.json";
import leaderboards from "../messages/zh-TW/leaderboards.json";
import order from "../messages/zh-TW/order.json";
import waitlist from "../messages/zh-TW/waitlist.json";

import { routing } from "../i18n/routing";
import { orderBoardStatusValues } from "../types/api";

import { registerMember } from "./accounts";
import {
  COUNTER_PATH,
  STORE,
  addLatteWithOatMilk,
  clickUntilVisible,
  moveOrder,
  newOwner,
  orderIdOf,
  placeCashOrder,
  scanOrderQr,
} from "./fixtures";
import { createStore } from "./stores";

const ALWAYS_OPEN = "Mo-Su 00:00-00:00";

const orderLatteAtCounter = async (page: Page) => {
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  await addLatteWithOatMilk(page, COUNTER_PATH);
  await placeCashOrder(page, COUNTER_PATH);

  return orderIdOf(page);
};

const chooseStore = async (page: Page, label: string, store: string) => {
  const option = page.getByRole("option", { name: store });
  await clickUntilVisible(page.getByRole("combobox", { name: label }), option);
  await option.click();
};

test("shows a store's hours, phone and closures on the home page and takes orders from there", async ({
  page,
  playwright,
}) => {
  // 門市清單快取一分鐘，新開的門市要等它更新
  test.slow();

  const { stores } = home;
  const { location } = company.about;
  const store = await createStore(playwright, {
    openingHours: ALWAYS_OPEN,
    telephone: "+886912345678",
  });
  // 店家時區的一週後
  const closure = new Date(Date.now() + (7 * 24 + 8) * 60 * 60 * 1_000)
    .toISOString()
    .slice(0, 10);
  await store.send("post", `/organizations/${store.slug}/special-hours`, {
    note: "E2E 員工旅遊",
    openingHours: null,
    validFrom: closure,
    validThrough: closure,
  });

  await expect
    .poll(
      async () =>
        (await (await page.request.get("/zh-TW")).text()).includes(store.slug),
      { intervals: [5_000], timeout: 120_000 },
    )
    .toBe(true);
  // iPhone 的安裝提示會蓋住門市選單下方
  await page.addInitScript(() =>
    localStorage.setItem("installPromptDismissed", "true"),
  );
  await page.goto("/zh-TW");
  await chooseStore(page, stores.selectOrganization.label, store.name);
  const card = page
    .locator(".MuiCard-root")
    .filter({ has: page.getByRole("heading", { name: store.name }) });
  const field = page.getByRole("combobox", {
    name: stores.selectOrganization.label,
  });
  await expect(field).toContainText(stores.open);
  await expect(card.getByText(stores.open, { exact: true })).toHaveCount(0);
  await expect(card.getByText(/測試路 1 號/)).toBeVisible();
  await expect(
    card.getByText(common.location.openingHours.allDay),
  ).toBeVisible();
  await expect(card.getByRole("link", { name: /912 345 678/ })).toBeVisible();
  await expect(card.getByText(/E2E 員工旅遊/)).toContainText(
    stores.specialHours.closed,
  );
  const menuPath = `/zh-TW/order/pickup/${store.slug}`;
  await expect(async () => {
    if (!page.url().endsWith(menuPath))
      await card
        .getByRole("link", { name: stores.pickup })
        .click({ timeout: 1_000 });
    await expect(page).toHaveURL(menuPath, { timeout: 5_000 });
  }).toPass();

  // 這頁的清單也有快取
  await expect(async () => {
    await page.goto("/zh-TW/company/about");
    expect(await page.content()).toContain(store.slug);
    await expect(
      page.getByRole("combobox", { name: location.selectOrganization.label }),
    ).toBeVisible({ timeout: 2_000 });
  }).toPass({ intervals: [5_000] });
  await chooseStore(page, location.selectOrganization.label, store.name);
  await expect(page.getByText(/測試路 1 號/).first()).toBeVisible();

  // 頁面一直開著，到了公休日要自己改成休息中
  await page.clock.install();
  await page.goto("/zh-TW");
  await chooseStore(page, stores.selectOrganization.label, store.name);
  await expect(field).toContainText(stores.open);
  await page.clock.fastForward(
    new Date(`${closure}T12:00:00+08:00`).getTime() - Date.now(),
  );
  await expect(field).toContainText(stores.closed);

  await store.remove();
});

test("keeps the about page when a store was just removed", async ({
  page,
  playwright,
}) => {
  // 門市清單快取一分鐘，等這間收進清單後再移除
  test.slow();

  const store = await createStore(playwright, { openingHours: ALWAYS_OPEN });
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/ko")).text()).includes(store.slug),
      { intervals: [5_000], timeout: 120_000 },
    )
    .toBe(true);
  await store.remove();

  // 第一次可能還是移除前的頁面，同時在背景重新產生
  await page.request.get("/ko/company/about");
  await page.goto("/ko/company/about");
  await expect(page.getByRole("heading").first()).toBeVisible();
});

test("shows a store that just opened on its own pages right away", async ({
  page,
  playwright,
}) => {
  // 門市清單快取一分鐘，先讓它停在開店之前
  await page.goto("/zh-TW/order/pickup");

  const store = await createStore(playwright, { openingHours: ALWAYS_OPEN });
  const field = page.getByRole("combobox", {
    name: order.organizationSlug.select.label,
  });

  await page.goto(`/zh-TW/order/pickup/${store.slug}`);
  await expect(field).toContainText(store.name);
  await expect(
    page.getByRole("button", { name: order.storeInfo }),
  ).toBeVisible();

  await page.goto(`/zh-TW/order-board/${store.slug}`);
  await expect(field).toContainText(store.name);

  await store.remove();
});

test("picks the pickup store from the same field the menu shows", async ({
  page,
  playwright,
}) => {
  // 門市清單快取一分鐘，新開的門市要等它更新
  test.slow();

  const store = await createStore(playwright, { openingHours: ALWAYS_OPEN });
  const field = page.getByRole("combobox", {
    name: order.organizationSlug.select.label,
  });
  const option = page.getByRole("option", { name: store.name });

  await expect(async () => {
    await page.goto("/zh-TW/order/pickup");
    await field.click({ timeout: 5_000 });
    await expect(option).toBeVisible({ timeout: 2_000 });
  }).toPass({ intervals: [5_000] });
  await expect(option).toContainText("桃園市大園區測試路 1 號");
  await expect(option).toContainText(home.stores.open);

  await option.click();
  await page.waitForURL(`/zh-TW/order/pickup/${store.slug}`);
  await expect(field).toContainText(store.name);
  await expect(field).toContainText(home.stores.open);

  await store.remove();
});

for (const [path, label] of [
  ["/zh-TW/order/pickup", order.mode.pickup.label],
  ["/zh-TW/order-board", order.board.label],
  ["/zh-TW/waitlist-board", waitlist.board.label],
])
  test(`goes back from a store to the store field on ${path}`, async ({
    page,
  }) => {
    await page.goto(`${path}/${STORE.slug}`);
    await page
      .getByLabel(appBar.breadcrumb)
      .getByRole("link", { name: label })
      .click();
    await page.waitForURL(path);

    const field = page.getByRole("combobox", {
      name: order.organizationSlug.select.label,
    });
    await expect(field).toContainText(
      order.organizationSlug.select.placeholder,
    );
    await field.click();
    await page.getByRole("option", { name: STORE.name }).click();
    await page.waitForURL(`${path}/${STORE.slug}`);
    await expect(field).toContainText(STORE.name);
  });

test("opens the terms from the home page and goes back", async ({ page }) => {
  await page.goto("/zh-TW");
  await page.locator("footer").getByRole("link", { name: "服務條款" }).click();
  await expect(page).toHaveURL(/\/zh-TW\/company\/terms/);
  await expect(page.getByRole("heading", { level: 1 }).visible()).toHaveText(
    /服務條款/,
  );

  await page.getByRole("link", { name: company.legal.back }).click();
  await page.waitForURL(({ pathname }) => pathname === "/zh-TW");
});

test("shows the whole privacy policy in every language", async ({ page }) => {
  await page.goto("/zh-TW");
  await page
    .locator("footer")
    .getByRole("link", { name: company.legal.privacy.label })
    .click();
  await expect(page).toHaveURL(/\/zh-TW\/company\/privacy/);
  await expect(page.getByRole("heading", { level: 1 }).visible()).toHaveText(
    /隱私權政策/,
  );
  const policy = page.locator("section").visible();
  for (const topic of [
    "連結 LINE 帳號時",
    "訂位：姓名、電話、備註（選填）",
    "線上購買寄杯與餐券的訂單不計",
  ])
    await expect(policy).toContainText(topic);

  for (const locale of routing.locales) {
    await page.goto(`/${locale}/company/privacy`);
    const sections = page.getByRole("heading", { level: 2, name: /^\d+\. / });
    await expect(sections).toHaveCount(11);
    // 目錄的每一項都連到同名的段落
    for (const heading of await sections.all())
      await expect(
        page.getByRole("link", { name: await heading.innerText() }),
      ).toHaveAttribute("href", `#${await heading.getAttribute("id")}`);
  }
});

test("keeps the dark mode after a reload", async ({ page }) => {
  await page.goto("/zh-TW");
  await clickUntilVisible(
    page.getByRole("button", { name: appBar.switchToDarkMode }),
    page.getByRole("button", { name: appBar.switchToLightMode }),
  );
  const background = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const dark = await background();

  await page.reload();
  await expect(
    page.getByRole("button", { name: appBar.switchToLightMode }),
  ).toBeVisible();
  expect(await background()).toBe(dark);

  await clickUntilVisible(
    page.getByRole("button", { name: appBar.switchToLightMode }),
    page.getByRole("button", { name: appBar.switchToDarkMode }),
  );
  await expect.poll(background).not.toBe(dark);
});

test("sends the old address of a renamed store to its new address", async ({
  page,
  playwright,
}) => {
  const store = await createStore(playwright, { openingHours: ALWAYS_OPEN });
  const slug = `${store.slug}-new`;
  await store.update({ slug });

  await page.goto(`/zh-TW/order/pickup/${store.slug}?from=qr`);
  await expect(page).toHaveURL(
    ({ pathname, searchParams }) =>
      pathname === `/zh-TW/order/pickup/${slug}` &&
      searchParams.get("from") === "qr",
  );

  await store.remove();
});

test("moves the customer's number across the order board without a reload", async ({
  baseURL,
  page,
  playwright,
}, testInfo) => {
  test.slow();

  const { board } = order;
  const owner = await newOwner(playwright, baseURL);
  const orderId = await orderLatteAtCounter(page);

  await page.goto(`/zh-TW/order-board/${STORE.slug}?orderId=${orderId}`);
  const mineIn = (status: keyof typeof board.status) =>
    page
      .locator(".MuiCard-root")
      .filter({
        has: page.getByRole("heading", { name: board.status[status] }),
      })
      .getByText(board.mine);
  await expect(mineIn("OrderPaymentDue")).toBeVisible();

  await moveOrder(owner, orderId, "OrderProcessing");
  await expect(mineIn("OrderProcessing")).toBeVisible({ timeout: 20_000 });
  await moveOrder(owner, orderId, "OrderPickupAvailable");
  await expect(mineIn("OrderPickupAvailable")).toBeVisible({ timeout: 20_000 });

  await test.step("stacks the statuses in the same order as the admin board", async () => {
    const boxes = await Promise.all(
      orderBoardStatusValues.map((status) =>
        page
          .locator(".MuiCard-root")
          .filter({
            has: page.getByRole("heading", { name: board.status[status] }),
          })
          .boundingBox(),
      ),
    );
    const tops = boxes.map((box) => box!.y);

    expect(new Set(boxes.map((box) => box!.x)).size).toBe(1);
    expect(tops).toEqual(tops.toSorted((a, b) => a - b));
  });

  await test.step("shows only the numbers in full screen", async () => {
    // iPhone 的 Safari 不支援全螢幕
    if (testInfo.project.name === "Mobile Safari") return;

    const paymentDue = page.getByRole("heading", {
      name: board.status.OrderPaymentDue,
    });
    await expect(paymentDue).toBeVisible();
    await page.getByRole("button", { name: board.fullscreen.enter }).click();
    await expect(paymentDue).toBeHidden();
    await expect(
      page.getByRole("heading", { name: board.status.OrderPickupAvailable }),
    ).toBeVisible();
    await page.getByRole("button", { name: board.fullscreen.exit }).click();
    await expect(paymentDue).toBeVisible();
  });

  await moveOrder(owner, orderId, "OrderDelivered");
  await expect(page.getByText(board.mine).visible()).toBeHidden({
    timeout: 20_000,
  });

  await owner.dispose();
});

test("ranks a member by visit days and spending after the order is picked up", async ({
  baseURL,
  page,
  playwright,
}) => {
  // 名次快取一分鐘
  test.slow();

  await page.goto("/zh-TW/leaderboards");
  await expect(
    page.getByText(leaderboards.mine.signIn).visible(),
  ).toBeVisible();

  await registerMember(page);
  const owner = await newOwner(playwright, baseURL);
  const orderId = await orderLatteAtCounter(page);
  for (const status of [
    "OrderProcessing",
    "OrderPickupAvailable",
    "OrderDelivered",
  ])
    await moveOrder(owner, orderId, status);
  await owner.dispose();

  const mine = page
    .locator(".MuiCard-root")
    .filter({ hasText: leaderboards.mine.label });
  const myRank = mine.getByRole("listitem");
  await expect(async () => {
    await page.goto(
      `/zh-TW/leaderboards?${new URLSearchParams({ organizationSlug: STORE.slug, scope: "store" })}`,
    );
    await expect(myRank).toContainText("1 天", { timeout: 2_000 });
  }).toPass({ intervals: [5_000] });
  await expect(myRank).toContainText(/第 \d+ 名/);

  await page
    .getByRole("combobox", { name: leaderboards.filter.organizationSlug })
    .click();
  await expect(
    page.getByRole("option", { name: /重慶南路一段 122 號/ }),
  ).toContainText(home.stores.open);
  await page.keyboard.press("Escape");

  // 沒有同意公開的會員只會顯示匿名
  await expect(
    page.getByText(leaderboards.anonymous).visible().first(),
  ).toBeVisible();

  await clickUntilVisible(
    page.getByRole("tab", { name: leaderboards.board.spending }),
    myRank.filter({ hasText: "135" }),
  );

  await page.getByRole("tab", { name: leaderboards.milestones.label }).click();
  const milestones = page.getByRole("tabpanel", {
    name: leaderboards.milestones.label,
  });
  await expect(milestones.getByText("第 1 位顧客")).toBeVisible();
  await expect(mine).toBeHidden();
  await expect(
    page.getByRole("combobox", { name: leaderboards.filter.period }),
  ).toBeHidden();

  await page.goto("/zh-TW/auth/member-tier");
  await expect(
    page
      .locator(".MuiCard-root")
      .filter({ hasText: leaderboards.mySerials.label })
      .getByRole("listitem")
      .filter({ hasText: STORE.name }),
  ).toContainText(/第 [\d,]+ 位顧客/);
});
