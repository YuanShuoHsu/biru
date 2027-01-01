import { type Page, expect, test as base } from "@playwright/test";

import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";
import reservations from "../messages/zh-TW/reservations.json";

import { registerMember } from "./accounts";
import {
  API_URL,
  DINE_IN_PATH,
  STORE,
  clickUntilVisible,
  enterDineIn,
  scanOrderQr,
} from "./fixtures";
import { type StoreFixture, addDiningTables, createStore } from "./stores";

const { cancel, edit, form, keep, mine, partySize, rules, status, table } =
  reservations;
const { customer } = order.checkout;

const DAY_MS = 24 * 60 * 60 * 1000;

const test = base.extend<{ store: StoreFixture }>({
  store: async ({ playwright }, provide) => {
    const store = await createStore(playwright, {
      openingHours: "Mo-Su 10:00-20:00",
    });
    await provide(store);
    await store.remove();
  },
});

const reservationsPath = (slug: string) => `/zh-TW/reservations/${slug}`;

// 明天的 MM/DD，下拉選單的日期另外帶年份和星期
const tomorrow = () =>
  new Intl.DateTimeFormat("zh-TW", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Taipei",
  }).format(Date.now() + DAY_MS);

const people = (count: number) => partySize.replace("{count}", String(count));

const choose = async (page: Page, label: string, option: RegExp | string) => {
  const listbox = page.getByRole("listbox");
  await clickUntilVisible(page.getByRole("combobox", { name: label }), listbox);
  await listbox.getByRole("option", { name: option }).click();
  await expect(listbox).toBeHidden();
};

const slot = (page: Page, time: string) =>
  page.getByRole("button", { name: new RegExp(time) });

const chooseTime = async (page: Page, count: number, time: string) => {
  await choose(page, form.partySize.label, people(count));
  await choose(page, form.date.label, new RegExp(tomorrow()));
  await slot(page, time).click();
  await expect(slot(page, time)).toHaveAttribute("aria-pressed", "true");
};

const statusChip = (page: Page, name: keyof typeof status) =>
  page
    .locator(".MuiChip-root")
    .getByText(status[name], { exact: true })
    .visible();

test("asks a guest to sign in and keeps the time they picked", async ({
  page,
  store,
}) => {
  await page.goto(reservationsPath(store.slug));
  await expect(page.getByText(reservations.closed).visible()).toBeVisible();

  await addDiningTables(store.request, store.slug, [1, 2]);
  await page.reload();
  await expect(page.getByText(rules.hold).visible()).toBeVisible();
  await expect(
    page.getByText(form.partySize.hint.replace("{count}", "4")).visible(),
  ).toBeVisible();
  await chooseTime(page, 2, "12:00");
  await page.getByRole("link", { name: form.signIn }).click();
  await page.waitForURL(({ pathname }) => pathname === "/zh-TW/auth/sign-in");

  const redirectTo = new URL(page.url()).searchParams.get("redirectTo");
  await registerMember(page);
  await page.goto(`/zh-TW${redirectTo}`);
  await expect(slot(page, "12:00")).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("combobox", { name: form.partySize.label }),
  ).toHaveText(people(2));
});

test("books a table, changes the time, confirms the visit and cancels", async ({
  browser,
  page,
  store,
}) => {
  test.slow();

  await addDiningTables(store.request, store.slug, [7, 8]);
  await registerMember(page);
  await page.goto(reservationsPath(store.slug));
  await chooseTime(page, 2, "12:00");
  await page.getByRole("textbox", { name: customer.name.label }).fill("E2E");
  await page
    .getByRole("textbox", { name: customer.telephone.label })
    .fill("0912345678");
  await page.getByRole("button", { name: form.submit }).click();

  await page.waitForURL(({ pathname }) =>
    pathname.startsWith(`${reservationsPath(store.slug)}/`),
  );
  await expect(statusChip(page, "booked")).toBeVisible();
  await expect(page.getByRole("heading", { name: "12:00" })).toBeVisible();
  await expect(
    page
      .getByText(reservations.tableNumber.replace("{number}", "7"), {
        exact: true,
      })
      .visible(),
  ).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto(reservationsPath(store.slug));
  await choose(guest, form.partySize.label, people(2));
  await choose(guest, form.date.label, new RegExp(tomorrow()));
  await expect(slot(guest, "12:00")).toBeDisabled();
  await expect(slot(guest, "14:00")).toBeEnabled();
  await guest.context().close();

  await page.getByRole("link", { name: edit.label }).click();
  // 自己訂走的時段仍可以選，改到重疊的時間也行
  await expect(slot(page, "12:00")).toBeEnabled();
  await slot(page, "13:00").click();
  await page.getByRole("button", { name: edit.submit }).click();
  await expect(page.getByText(edit.success)).toBeVisible();
  await expect(page.getByRole("heading", { name: "13:00" })).toBeVisible();

  await page.getByRole("button", { name: keep.label }).click();
  await expect(page.getByText(keep.done)).toBeVisible();

  // 送出後畫面會重抓一次，Safari 這時換網址會被 Next.js 拉回原頁，所以另開分頁回來看
  const later = await page.context().newPage();
  await later.goto(reservationsPath(store.slug));
  await expect(
    later.getByRole("heading", { exact: true, name: mine }).visible(),
  ).toBeVisible();
  await later.getByRole("link", { name: /13:00/ }).click();

  const confirmation = later.getByRole("dialog", { name: cancel.label });
  await clickUntilVisible(
    later.getByRole("button", { name: cancel.label }),
    confirmation,
  );
  await confirmation.getByRole("button", { name: dialog.confirm }).click();
  await expect(later.getByText(cancel.success)).toBeVisible();
  await expect(statusChip(later, "cancelled")).toBeVisible();
  await expect(
    later.getByRole("link", { name: reservations.again }),
  ).toBeVisible();
});

// 訂位最晚要在 2 小時前成立，測試等不到能入座的時間，所以替換查詢結果
test("seats the reservation after the guest scans the table and confirms", async ({
  page,
}) => {
  const tableUrl = `${API_URL}/api/organizations/${STORE.slug}/reservations/table`;
  await page.route(tableUrl, (route) =>
    route.fulfill({
      json: {
        checkIn: {
          maskedName: "王○明",
          partySize: 2,
          startAt: "2026-01-01T04:00:00.000Z",
        },
        nextStartAt: "2026-01-01T10:30:00.000Z",
      },
    }),
  );
  let checkedIn = 0;
  await page.route(`${tableUrl}/check-in`, (route) => {
    checkedIn += 1;

    return route.fulfill({ status: 204 });
  });

  await scanOrderQr(page, "dineIn");
  await page.waitForURL(({ pathname }) => pathname === DINE_IN_PATH);

  const checkIn = page.getByRole("dialog", { name: table.checkIn.title });
  await expect(checkIn).toContainText("王○明");
  await expect(checkIn).toContainText("12:00");
  await checkIn.getByRole("button", { name: table.checkIn.submit }).click();
  await expect(page.getByText(table.checkIn.success)).toBeVisible();
  expect(checkedIn).toBe(1);
  await expect(page.getByText(/18:30/)).toBeVisible();
});

test("keeps a way to check in after the prompt is closed and stops asking once the table is taken", async ({
  page,
}) => {
  const tableUrl = `${API_URL}/api/organizations/${STORE.slug}/reservations/table`;
  let seated = false;
  await page.route(tableUrl, (route) =>
    route.fulfill({
      json: {
        checkIn: seated
          ? null
          : {
              maskedName: "王○明",
              partySize: 2,
              startAt: "2026-01-01T04:00:00.000Z",
            },
        nextStartAt: null,
      },
    }),
  );
  await page.route(`${tableUrl}/check-in`, (route) => {
    seated = true;

    return route.fulfill({ json: { message: "已入座" }, status: 409 });
  });

  await scanOrderQr(page, "dineIn");
  await page.waitForURL(({ pathname }) => pathname === DINE_IN_PATH);

  const checkIn = page.getByRole("dialog", { name: table.checkIn.title });
  const reopen = page.getByText(
    table.checkIn.reopen.replace("{time}", "12:00"),
  );
  await checkIn.getByRole("button", { name: table.checkIn.decline }).click();
  await expect(checkIn).toBeHidden();
  await expect(reopen.visible()).toBeVisible();

  await page
    .getByRole("button", { name: table.checkIn.submit })
    .visible()
    .click();
  await checkIn.getByRole("button", { name: table.checkIn.submit }).click();
  await expect(page.getByText("已入座", { exact: true })).toBeVisible();
  await expect(checkIn).toBeHidden();
  await expect(reopen).toBeHidden();
});

test("asks after the item dialog closes and still checks in", async ({
  page,
}) => {
  const tableUrl = `${API_URL}/api/organizations/${STORE.slug}/reservations/table`;
  let opened = false;
  let asked = false;
  await page.route(tableUrl, (route) => {
    asked = opened;

    return route.fulfill({
      json: {
        checkIn: opened
          ? {
              maskedName: "王○明",
              partySize: 2,
              startAt: "2026-01-01T04:00:00.000Z",
            }
          : null,
        nextStartAt: null,
      },
    });
  });
  let checkedIn = 0;
  await page.route(`${tableUrl}/check-in`, (route) => {
    checkedIn += 1;

    return route.fulfill({ status: 204 });
  });

  await enterDineIn(page, "dineIn");
  const item = page.getByRole("dialog", { name: "Latte" });
  await clickUntilVisible(
    page.getByRole("button", { name: /^Latte/ }).last(),
    item,
  );
  opened = true;
  await expect(async () => {
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    expect(asked).toBe(true);
  }).toPass();
  await item.getByRole("button", { name: dialog.close }).last().click();

  const checkIn = page.getByRole("dialog", { name: table.checkIn.title });
  await checkIn.getByRole("button", { name: table.checkIn.submit }).click();
  await expect(page.getByText(table.checkIn.success)).toBeVisible();
  expect(checkedIn).toBe(1);
});
