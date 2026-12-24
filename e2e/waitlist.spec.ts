import { randomInt } from "node:crypto";

import {
  type APIRequestContext,
  type Browser,
  type Page,
  expect,
  test as base,
} from "@playwright/test";

import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";
import waitlist from "../messages/zh-TW/waitlist.json";

import {
  API_URL,
  STORE,
  clickUntilVisible,
  enterDineIn,
  newOwner,
} from "./fixtures";
import {
  type StoreFixture,
  addDiningTables,
  createStore,
  removeDiningTables,
} from "./stores";

const { board, form, groups, rejoin, ticket, unavailable } = waitlist;

const ALWAYS_OPEN = "Mo-Su 00:00-00:00";
// 沒連上即時更新時每 15 秒輪詢一次
const LIVE_UPDATE = { timeout: 20_000 };

const test = base.extend<{ store: StoreFixture }>({
  // 叫號和組數會互相影響，每個測試一間自己的門市
  store: async ({ playwright }, provide) => {
    const store = await createStore(playwright, {
      openingHours: ALWAYS_OPEN,
    });
    await addDiningTables(store.request, store.slug, [1]);
    await provide(store);
    await store.remove();
  },
});

const newPhone = () => `09${String(randomInt(1e8)).padStart(8, "0")}`;

const waitlistUrl = (slug: string) =>
  `${API_URL}/api/organizations/${slug}/waitlist`;

const waitlistQrPath = async (request: APIRequestContext, slug: string) => {
  const response = await request.get(`${waitlistUrl(slug)}/qr-token`);
  expect(response.ok(), await response.text()).toBe(true);
  const { token } = (await response.json()) as { token: string };

  return `/api/organizations/${slug}/waitlist/qr?${new URLSearchParams({ token })}`;
};

const register = async (
  request: APIRequestContext,
  slug: string,
  partySize = 2,
) => {
  const scanned = await request.get(
    `${API_URL}${await waitlistQrPath(request, slug)}`,
    { maxRedirects: 0 },
  );
  expect(scanned.status()).toBe(303);

  const response = await request.post(`${waitlistUrl(slug)}/tickets`, {
    data: {
      name: "E2E",
      partySize,
      phoneNumber: newPhone().replace(/^0/, "+886"),
    },
  });
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as { id: string; ticketNumber: string };
};

const moveTicket = async (
  request: APIRequestContext,
  slug: string,
  ticketId: string,
  status: "called" | "noShow" | "seated",
) => {
  const response = await request.patch(
    `${waitlistUrl(slug)}/tickets/${ticketId}/transitions/${status}`,
  );
  expect(response.ok(), await response.text()).toBe(true);
};

const waitlistPath = (slug: string) => `/zh-TW/waitlist/${slug}`;

const scanWaitlistQr = async (page: Page, { request, slug }: StoreFixture) => {
  await page.goto(await waitlistQrPath(request, slug));
  await page.waitForURL(({ pathname }) => pathname === waitlistPath(slug));
};

const nameField = (page: Page) =>
  page.getByRole("textbox", { name: order.checkout.customer.name.label });

const fillTicketForm = async (page: Page, phone: string) => {
  await clickUntilVisible(
    page.getByRole("combobox", { name: form.partySize.label }),
    page.getByRole("listbox"),
  );
  await page
    .getByRole("option", {
      exact: true,
      name: form.partySize.value.replace("{count}", "2"),
    })
    .click();
  await nameField(page).fill("E2E");
  await page
    .getByRole("textbox", { name: order.checkout.customer.telephone.label })
    .fill(phone);
};

const submitTicketForm = (page: Page) =>
  page.getByRole("button", { name: form.submit }).click();

const waitForTicket = async (page: Page, slug: string) => {
  await page.waitForURL(({ pathname }) =>
    pathname.startsWith(`${waitlistPath(slug)}/`),
  );

  return new URL(page.url()).pathname;
};

const showsTicketNumber = (page: Page, ticketNumber: string) =>
  expect(
    page.getByRole("heading", { exact: true, name: ticketNumber }),
  ).toBeVisible();

// 統計格的標籤和數值在同一個容器，隱藏的是 Next.js 保留的上一頁
const statTile = (page: Page, label: string) =>
  page
    .getByText(label, { exact: true })
    .filter({ visible: true })
    .locator("../..");

const statusChip = (page: Page, status: keyof typeof ticket.status) =>
  page
    .locator(".MuiChip-root")
    .getByText(ticket.status[status], { exact: true })
    .filter({ visible: true });

const newGuest = async (browser: Browser) =>
  (await browser.newContext()).newPage();

test("asks to scan the QR code, then takes a ticket and follows it until it is called", async ({
  page,
  store,
}) => {
  const ahead = await register(store.request, store.slug);

  await page.goto(waitlistPath(store.slug));
  await expect(
    page.getByText(waitlist.qrRequired).filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: form.submit })).toBeHidden();

  await scanWaitlistQr(page, store);
  await fillTicketForm(page, newPhone());
  await submitTicketForm(page);

  const ticketPath = await waitForTicket(page, store.slug);
  await showsTicketNumber(page, "A002");
  await expect(statusChip(page, "waiting")).toBeVisible();
  await expect(statTile(page, ticket.stats.current)).toContainText("—");
  await expect(statTile(page, ticket.stats.ahead)).toContainText(
    ticket.stats.aheadValue.replace("{count}", "1"),
  );

  await moveTicket(store.request, store.slug, ahead.id, "called");
  await expect(statTile(page, ticket.stats.current)).toContainText(
    "A001",
    LIVE_UPDATE,
  );
  await expect(statTile(page, ticket.stats.ahead)).toContainText(
    ticket.stats.aheadValue.replace("{count}", "0"),
  );

  await moveTicket(
    store.request,
    store.slug,
    String(ticketPath.split("/").pop()),
    "called",
  );
  await expect(statusChip(page, "called")).toBeVisible(LIVE_UPDATE);
  await expect(statTile(page, ticket.stats.reply)).toContainText(
    ticket.stats.notReplied,
  );
  const deadline = statTile(page, ticket.stats.deadline);
  const calledDeadline = await deadline.innerText();
  expect(calledDeadline).toMatch(/\d{1,2}:\d{2}/);

  await page.getByRole("button", { name: ticket.confirm.label }).click();
  await expect(
    page.getByText(ticket.confirm.success.replace("{ticketNumber}", "A002")),
  ).toBeVisible();
  await expect(statTile(page, ticket.stats.reply)).toContainText(
    ticket.stats.replied,
  );
  await expect(
    page.getByRole("button", { name: ticket.confirm.label }),
  ).toBeHidden();
  // 回覆保留後，報到期限從 10 分鐘延長為 20 分鐘
  await expect(deadline).not.toHaveText(calledDeadline);

  await page.getByRole("button", { name: ticket.done }).click();
  await page.waitForURL(
    ({ pathname }) => pathname === waitlistPath(store.slug),
  );
  await expect(nameField(page)).toHaveValue("");
});

// 候位平板故障時，店員用自己的手機幫沒有手機的客人取號
test("takes tickets for two parties in a row on the same phone", async ({
  page,
  store,
}) => {
  await scanWaitlistQr(page, store);
  await fillTicketForm(page, newPhone());
  await submitTicketForm(page);
  const firstPath = await waitForTicket(page, store.slug);
  await showsTicketNumber(page, "A001");

  await page.getByRole("button", { name: ticket.done }).click();
  await page.waitForURL(
    ({ pathname }) => pathname === waitlistPath(store.slug),
  );
  await fillTicketForm(page, newPhone());
  await submitTicketForm(page);

  expect(await waitForTicket(page, store.slug)).not.toBe(firstPath);
  await showsTicketNumber(page, "A002");
  await expect(statTile(page, ticket.stats.ahead)).toContainText(
    ticket.stats.aheadValue.replace("{count}", "1"),
  );
});

test("shares the ticket with a companion who gives it up", async ({
  browser,
  page,
  store,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      value: async ({ url }: ShareData) => {
        sessionStorage.setItem("e2e-shared-url", String(url));
      },
    });
  });
  await scanWaitlistQr(page, store);
  await fillTicketForm(page, newPhone());
  await submitTicketForm(page);
  const ticketPath = await waitForTicket(page, store.slug);

  await expect(async () => {
    await page.getByRole("button", { name: ticket.share.label }).click();
    const sharedUrl = await page.evaluate(() =>
      sessionStorage.getItem("e2e-shared-url"),
    );
    expect(new URL(String(sharedUrl)).pathname).toBe(
      ticketPath.replace("/zh-TW", ""),
    );
  }).toPass();

  const companion = await newGuest(browser);
  await companion.goto(ticketPath);
  await showsTicketNumber(companion, "A001");
  const cancelDialog = companion.getByRole("dialog", {
    name: ticket.cancel.label,
  });
  await clickUntilVisible(
    companion.getByRole("button", { name: ticket.cancel.label }),
    cancelDialog,
  );
  await expect(cancelDialog).toContainText("A001");
  await cancelDialog
    .getByRole("button", { exact: true, name: dialog.confirm })
    .click();
  await expect(
    companion.getByText(
      ticket.cancel.success.replace("{ticketNumber}", "A001"),
    ),
  ).toBeVisible();
  await companion.context().close();

  await expect(statusChip(page, "cancelled")).toBeVisible(LIVE_UPDATE);
  await expect(page.getByText(ticket.message.cancelled)).toBeVisible();
  await expect(
    page.getByRole("button", { name: ticket.confirm.label }),
  ).toBeHidden();
  await page.getByRole("button", { name: ticket.again }).click();
  await expect(page.getByRole("button", { name: form.submit })).toBeVisible();
});

test("keeps one ticket per phone number and reopens it when the reply was lost", async ({
  browser,
  page,
  store,
}) => {
  const phone = newPhone();
  await scanWaitlistQr(page, store);

  let lost = false;
  await page.route("**/waitlist/tickets", async (route) => {
    if (lost) return route.continue();
    lost = true;
    await route.fetch();
    return route.abort();
  });
  await fillTicketForm(page, phone);
  await submitTicketForm(page);
  await expect.poll(() => lost).toBe(true);
  await expect(page.getByRole("button", { name: form.submit })).toBeEnabled();
  await nameField(page).fill("E2E again");
  await submitTicketForm(page);
  await waitForTicket(page, store.slug);
  await showsTicketNumber(page, "A001");

  const another = await newGuest(browser);
  await scanWaitlistQr(another, store);
  await fillTicketForm(another, phone);
  await submitTicketForm(another);
  await expect(another.getByText("此電話號碼已在候位中")).toBeVisible();
  expect(new URL(another.url()).pathname).toBe(waitlistPath(store.slug));
  await another.context().close();
});

test("queues a skipped ticket again once its guest comes back and scans the QR code", async ({
  page,
  store,
}) => {
  await scanWaitlistQr(page, store);
  await fillTicketForm(page, newPhone());
  await submitTicketForm(page);
  const ticketPath = await waitForTicket(page, store.slug);
  const ticketId = String(ticketPath.split("/").pop());
  for (let count = 0; count < 3; count++)
    await register(store.request, store.slug);
  const skip = async () => {
    for (const status of ["called", "noShow"] as const)
      await moveTicket(store.request, store.slug, ticketId, status);
  };

  await skip();
  await expect(statusChip(page, "noShow")).toBeVisible(LIVE_UPDATE);
  await expect(page.getByText(ticket.message.rejoin)).toBeVisible();
  await expect(statTile(page, ticket.stats.deadline)).toContainText(
    /\d{1,2}:\d{2}/,
  );
  await expect(page.getByRole("button", { name: ticket.again })).toBeHidden();

  // 過號前掃的 QR code 不算回到店內
  const unscanned = page.waitForResponse("**/waitlist/tickets/rejoin");
  await page.goto(waitlistPath(store.slug));
  expect(await (await unscanned).json()).toEqual({ ticket: null });

  const rejoined = page.waitForResponse("**/waitlist/tickets/rejoin");
  await scanWaitlistQr(page, store);
  expect(await (await rejoined).json()).toMatchObject({
    ticket: { aheadCount: 2, id: ticketId },
  });
  await page.waitForURL(({ pathname }) => pathname === ticketPath);
  await expect(
    page.getByText(
      rejoin.success.replace("{ticketNumber}", "A001").replace("{count}", "2"),
    ),
  ).toBeVisible();
  await expect(statusChip(page, "waiting")).toBeVisible();
  await expect(statTile(page, ticket.stats.ahead)).toContainText(
    ticket.stats.aheadValue.replace("{count}", "2"),
  );

  await skip();
  await expect(statusChip(page, "noShow")).toBeVisible(LIVE_UPDATE);
  await expect(page.getByText(ticket.message.noShow)).toBeVisible();
  await expect(page.getByRole("button", { name: ticket.again })).toBeVisible();
});

test("seats the held ticket when the table QR code is scanned", async ({
  baseURL,
  page,
  playwright,
}) => {
  const owner = await newOwner(playwright, baseURL);
  const { id, ticketNumber } = await register(owner, STORE.slug);
  const ticketPath = `${waitlistPath(STORE.slug)}/${id}`;
  await page.goto(ticketPath);
  await expect(statusChip(page, "waiting")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => JSON.stringify(localStorage)))
    .toContain(id);

  await moveTicket(owner, STORE.slug, id, "called");
  await owner.dispose();
  await expect(statusChip(page, "called")).toBeVisible(LIVE_UPDATE);

  const seated = page.waitForResponse("**/waitlist/tickets/seat");
  await enterDineIn(page, "dineIn");
  const { tickets } = (await (await seated).json()) as {
    tickets: { ticketNumber: string }[];
  };
  expect(tickets.map((seated) => seated.ticketNumber)).toEqual([ticketNumber]);

  await page.goto(ticketPath);
  await expect(statusChip(page, "seated")).toBeVisible();
  await expect(
    page.getByText(ticket.message.seated).filter({ visible: true }),
  ).toBeVisible();
});

test("shows the called numbers and waiting parties on the board", async ({
  page,
  store,
}) => {
  const first = await register(store.request, store.slug);
  const second = await register(store.request, store.slug);
  await register(store.request, store.slug, 4);

  const group = (prefix: string) =>
    page.locator(".MuiCard-root").filter({
      has: page.getByRole("heading", {
        name: groups.group.replace("{prefix}", prefix),
      }),
    });
  const waiting = (count: number) =>
    groups.waitingValue.replace("{count}", String(count));

  await page.goto(`/zh-TW/waitlist-board/${store.slug}`);
  for (const [prefix, count] of [
    ["A", 2],
    ["B", 1],
    ["C", 0],
  ] as const) {
    await expect(group(prefix)).toContainText(board.empty);
    await expect(group(prefix)).toContainText(waiting(count));
  }

  await moveTicket(store.request, store.slug, first.id, "called");
  await expect(group("A")).toContainText("A001", LIVE_UPDATE);
  await expect(group("A")).toContainText(waiting(1));

  await moveTicket(store.request, store.slug, second.id, "called");
  await expect(group("A").locator(".MuiTypography-h1")).toHaveText(
    "A002",
    LIVE_UPDATE,
  );
  await expect(group("A")).toContainText("A001");
  await expect(group("A")).toContainText(waiting(0));

  await moveTicket(store.request, store.slug, second.id, "seated");
  await expect(group("A").locator(".MuiTypography-h1")).toHaveText(
    "A001",
    LIVE_UPDATE,
  );
  await expect(group("B")).toContainText(board.empty);
});

const HOUR_MS = 60 * 60 * 1000;

const timeFromNow = (hours: number) =>
  new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Taipei",
  }).format(Date.now() + hours * HOUR_MS);

for (const [reason, fields] of [
  ["disabled", () => ({ openingHours: ALWAYS_OPEN })],
  [
    "closed",
    () => ({ openingHours: `Mo-Su ${timeFromNow(3)}-${timeFromNow(5)}` }),
  ],
  [
    "cutoff",
    () => ({ openingHours: `Mo-Su ${timeFromNow(-3)}-${timeFromNow(0.5)}` }),
  ],
] as const)
  test(`explains why no ticket can be taken: ${reason}`, async ({
    page,
    store,
  }) => {
    await store.update(fields());
    if (reason === "disabled")
      await removeDiningTables(store.request, store.slug);

    // 串流載入時，隱藏的伺服器內容會和畫面上的內容短暫並存
    const notice = page
      .getByText(unavailable[reason])
      .filter({ visible: true });

    await scanWaitlistQr(page, store);
    await expect(notice).toBeVisible();
    await expect(page.getByRole("button", { name: form.submit })).toBeHidden();

    await page.goto(`/zh-TW/waitlist-board/${store.slug}`);
    await expect(notice).toBeVisible();
  });
