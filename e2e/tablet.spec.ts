import {
  type APIRequestContext,
  type Page,
  expect,
  test,
} from "@playwright/test";

import {
  TABLET_IDLE_COUNTDOWN_MS,
  TABLET_IDLE_MS,
  TABLET_MANIFEST_PATH,
  TABLET_PAYMENT_IDLE_MS,
} from "../constants/tablet";
import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";
import tablet from "../messages/zh-TW/tablet.json";
import waitlist from "../messages/zh-TW/waitlist.json";

import { ECPAY_STAGE_URL, mockEmbeddedPayment } from "./embeddedPayment";
import {
  API_URL,
  OWNER_STATE,
  STORE,
  addLatteWithOatMilk,
  clickUntilVisible,
  dineInLabel,
  fillCashCheckout,
  fillCustomer,
  pickCarrier,
} from "./fixtures";
import { readQrCode } from "./qrCodes";
import {
  TABLETS_URL,
  TABLET_PATH,
  homeTitle,
  pairTablet,
  showsPairingCode,
} from "./tablets";
import { waitlistUrl } from "./waitlists";

const modeButton = (page: Page, mode: "counter" | "dineIn") =>
  page.getByRole("button", { name: order.mode[mode].label });

let owner: APIRequestContext;

test.beforeEach(async ({ baseURL, playwright }) => {
  owner = await playwright.request.newContext({
    extraHTTPHeaders: { origin: String(baseURL) },
    storageState: OWNER_STATE,
  });
});

test.afterEach(() => owner.dispose());

// https://playwright.dev/docs/api/class-page#page-unroute-all
test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

const takeNumber = async (page: Page, phone: string) => {
  const { form } = waitlist;
  await clickUntilVisible(
    page.getByRole("combobox", { name: form.partySize.label }),
    page.getByRole("listbox"),
  );
  await page
    .getByRole("option", { name: form.partySize.value.replace("{count}", "2") })
    .click();
  await page
    .getByRole("textbox", { name: order.checkout.customer.name.label })
    .fill("E2E");
  await page
    .getByRole("textbox", { name: order.checkout.customer.telephone.label })
    .fill(phone);
  const taken = page.waitForResponse("**/waitlist/tickets");
  await page.getByRole("button", { name: form.submit }).click();
  const { id, ticketNumber } = (await (await taken).json()) as {
    id: string;
    ticketNumber: string;
  };

  await expect(
    page.getByRole("heading", { name: tablet.ticket.title }),
  ).toBeVisible();
  await expect(
    page.getByText(ticketNumber, { exact: true }).visible(),
  ).toBeVisible();

  return { id, ticketNumber };
};

const numberButton = (page: Page, ticketNumber: string, phone: string) =>
  page.getByRole("button", {
    name: new RegExp(`^${ticketNumber}.*${phone.slice(-3)}$`),
  });

const openCheckout = async (page: Page) => {
  await page.goto(`${new URL(page.url()).pathname}/checkout`);
  await expect(
    page.getByRole("textbox", { name: order.checkout.customer.name.label }),
  ).toBeEditable();
};

const sitAtTable = async (page: Page) => {
  const table = page.getByRole("button", {
    exact: true,
    name: order.mode.dineIn.tableNumber.value.replace("{tableNumber}", "1"),
  });
  // 其他測試同時叫號時，會先問客人是不是候位的
  const skipClaim = page.getByRole("button", { name: tablet.claim.skip });
  await clickUntilVisible(modeButton(page, "dineIn"), table.or(skipClaim));
  if (await skipClaim.isVisible()) await skipClaim.click();
  await table.click();
  const { select: partySize } = order.mode.dineIn.partySize;
  await page
    .getByRole("button", {
      exact: true,
      name: partySize.value.replace("{count}", "2"),
    })
    .click();
  const menuPath = `${TABLET_PATH}/order/dine-in/${STORE.slug}`;
  await page.waitForURL(
    ({ pathname, searchParams }) =>
      pathname === menuPath &&
      searchParams.get("tableNumber") === "1" &&
      searchParams.get("partySize") === "2",
  );

  return { menuPath, search: "?tableNumber=1&partySize=2" };
};

test("opens tablet mode from the home screen icon", async ({ page }) => {
  await page.goto(TABLET_PATH);
  const manifest = page.locator('link[rel="manifest"]');
  await expect(manifest).toHaveCount(1);
  await expect(manifest).toHaveAttribute("href", TABLET_MANIFEST_PATH);

  const response = await page.request.get(TABLET_MANIFEST_PATH);
  expect(await response.json()).toMatchObject({
    display: "standalone",
    name: tablet.title,
    start_url: TABLET_PATH,
  });
});

test("takes a takeout order without a QR code, keeps the pickup number until done and returns to a new code once it is revoked", async ({
  page,
}, testInfo) => {
  const { code, id } = await pairTablet(
    page,
    owner,
    `E2E order ${testInfo.project.name}`,
    "order",
  );

  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });
  await expect(
    page.getByText(STORE.name, { exact: true }).visible(),
  ).toBeVisible();
  await modeButton(page, "counter").click();

  const menuPath = `${TABLET_PATH}/order/counter/${STORE.slug}`;
  await page.waitForURL(({ pathname }) => pathname === menuPath);
  await addLatteWithOatMilk(page, menuPath);
  await expect(
    page.getByRole("button", { name: order.sharedCart.label }),
  ).toBeHidden();
  await openCheckout(page);

  const { checkout } = order;
  for (const method of [checkout.payment.ApplePay, checkout.payment.Credit])
    await expect(page.getByRole("radio", { name: method })).toBeDisabled();
  await expect(
    page.getByRole("radio", { name: checkout.payment.TWQR }),
  ).toBeEnabled();

  const name = page.getByRole("textbox", {
    name: checkout.customer.name.label,
  });
  await expect(name).toHaveAttribute("autocomplete", "off");
  await name.fill("E2E");
  await page
    .getByRole("textbox", { name: checkout.customer.telephone.label })
    .fill("0912345678");
  await pickCarrier(page, checkout.invoice.none);
  await page.getByRole("radio", { name: checkout.payment.Cash }).check();
  await page.getByRole("button", { name: checkout.placeOrder }).click();

  await expect(
    page.getByRole("heading", { name: tablet.complete.cash.title }),
  ).toBeVisible();
  await expect(
    page.getByText(order.complete.pickupNumber, { exact: true }).visible(),
  ).toBeVisible();
  const completeUrl = page.url();
  await page.evaluate(() => {
    localStorage.setItem("e2e-previous-customer", "E2E");
    sessionStorage.setItem("e2e-previous-customer", "E2E");
  });
  await page.getByRole("button", { name: tablet.complete.done }).click();

  await expect(homeTitle(page)).toBeVisible();
  expect(
    await page.evaluate(() => [
      localStorage.getItem("e2e-previous-customer"),
      sessionStorage.getItem("e2e-previous-customer"),
    ]),
  ).toEqual([null, null]);
  await page.goto(completeUrl);
  await expect(
    page.getByRole("button", { name: tablet.complete.home }),
  ).toBeVisible();
  await expect(
    page.getByText(order.complete.pickupNumber, { exact: true }).visible(),
  ).toBeHidden();

  const nextCode = await showsPairingCode(page, async () => {
    const revoked = await owner.delete(`${TABLETS_URL}/${id}`);
    expect(revoked.ok()).toBe(true);
  });
  expect(nextCode).not.toBe(code);
});

test("stops new waitlist numbers on the tablet's home screen, but still lets skipped guests in", async ({
  page,
}, testInfo) => {
  const noShowUrl = `${waitlistUrl(STORE.slug)}/tickets/no-show`;
  await page.route(noShowUrl, (route) => route.fulfill({ json: [] }));
  await page.route(waitlistUrl(STORE.slug), async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      json: { ...(await response.json()), cutoff: true },
      response,
    });
  });
  await pairTablet(page, owner, `E2E cutoff ${testInfo.project.name}`, "order");
  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });

  const joinWaitlist = page.getByRole("button", {
    name: tablet.home.waitlist.label,
  });
  await expect(page.getByText(waitlist.unavailable.cutoff)).toBeVisible();
  await expect(joinWaitlist).toBeDisabled();
  await expect(modeButton(page, "dineIn")).toBeEnabled();

  await page.route(noShowUrl, (route) =>
    route.fulfill({
      json: [
        {
          createdAt: new Date().toISOString(),
          id: "skipped",
          partySize: 2,
          phoneSuffix: "678",
          ticketNumber: "A012",
        },
      ],
    }),
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: tablet.rejoin.label }),
  ).toBeEnabled();
  await expect(joinWaitlist).toBeDisabled();
});

test("picks a table on the tablet and clears everything after it is left idle", async ({
  page,
}, testInfo) => {
  await pairTablet(page, owner, `E2E idle ${testInfo.project.name}`, "order");
  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });

  const { menuPath, search } = await sitAtTable(page);
  await page.goto(`${menuPath}/cart${search}`);
  await expect(
    page
      .getByText(order.mode.dineIn.tableNumber.label, { exact: true })
      .visible(),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", {
      name: order.mode.dineIn.partySize.select.label,
    }),
  ).toHaveText(
    order.mode.dineIn.partySize.select.value.replace("{count}", "2"),
  );

  await page.clock.install();
  await page.goto(`${TABLET_PATH}/order/counter/${STORE.slug}`);
  await expect(
    page.getByRole("button", { name: tablet.restart }),
  ).toBeVisible();

  const idleDialog = page.getByRole("dialog", { name: tablet.idle.title });
  await page.clock.runFor(TABLET_IDLE_MS + 2_000);
  await expect(idleDialog).toBeVisible();
  await idleDialog.getByRole("button", { name: tablet.idle.continue }).click();
  await page.clock.runFor(2_000);
  await expect(idleDialog).toBeHidden();

  await page.clock.runFor(TABLET_IDLE_MS + TABLET_IDLE_COUNTDOWN_MS + 2_000);
  await page.waitForURL(({ pathname }) => pathname === TABLET_PATH);
  await expect(homeTitle(page)).toBeVisible();
});

test("takes a waitlist number on the order tablet, checks in again after being skipped, then seats the guest", async ({
  page,
}, testInfo) => {
  const phone =
    testInfo.project.name === "Mobile Chrome" ? "0911000003" : "0911000004";
  const ticketsUrl = `${waitlistUrl(STORE.slug)}/tickets`;

  await pairTablet(page, owner, `E2E claim ${testInfo.project.name}`, "order");
  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: tablet.home.waitlist.label }).click();
  const { id, ticketNumber } = await takeNumber(page, phone);
  await expect(
    page.getByText(
      tablet.ticket.seat.replace("{mode}", order.mode.dineIn.label),
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: tablet.ticket.done }).click();
  await expect(homeTitle(page)).toBeVisible();

  const moveTo = async (status: "called" | "noShow") => {
    const moved = await owner.patch(
      `${ticketsUrl}/${id}/transitions/${status}`,
    );
    expect(moved.ok(), await moved.text()).toBe(true);
  };
  const { claim, rejoin } = tablet;
  const mine = numberButton(page, ticketNumber, phone);

  await moveTo("called");
  await moveTo("noShow");
  await page.reload();
  await clickUntilVisible(
    page.getByRole("button", { name: rejoin.label }),
    mine,
  );
  await mine.click();
  await page
    .getByRole("dialog", { name: rejoin.label })
    .getByRole("button", { exact: true, name: dialog.confirm })
    .click();
  await expect(
    page.getByRole("heading", { name: tablet.ticket.rejoinedTitle }),
  ).toBeVisible();
  await page.getByRole("button", { name: tablet.ticket.done }).click();
  await expect(homeTitle(page)).toBeVisible();

  await moveTo("called");
  await clickUntilVisible(modeButton(page, "dineIn"), mine);
  await mine.click();
  const confirmation = page.getByRole("dialog", { name: claim.label });
  await expect(confirmation).toContainText(ticketNumber);
  await confirmation
    .getByRole("button", { exact: true, name: dialog.confirm })
    .click();

  await expect(
    page.getByText(
      waitlist.tableSeat.success.replace("{ticketNumbers}", ticketNumber),
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: tablet.home.tableNumber }),
  ).toBeVisible();
  const ticket = await owner.get(`${ticketsUrl}/${id}`);
  expect(await ticket.json()).toMatchObject({ status: "seated" });
});

test("takes a waitlist number on the waitlist tablet and checks in again after being skipped", async ({
  page,
}, testInfo) => {
  await pairTablet(
    page,
    owner,
    `E2E waitlist ${testInfo.project.name}`,
    "waitlist",
  );
  await page.waitForURL(
    ({ pathname }) => pathname === `${TABLET_PATH}/waitlist/${STORE.slug}`,
    { timeout: 15_000 },
  );

  const phone =
    testInfo.project.name === "Mobile Chrome" ? "0911000001" : "0911000002";
  const { id, ticketNumber } = await takeNumber(page, phone);
  await page.getByRole("button", { name: tablet.ticket.done }).click();
  await expect(
    page.getByRole("textbox", { name: order.checkout.customer.name.label }),
  ).toHaveValue("");

  for (const status of ["called", "noShow"]) {
    const moved = await owner.patch(
      `${API_URL}/api/organizations/${STORE.slug}/waitlist/tickets/${id}/transitions/${status}`,
    );
    expect(moved.ok(), await moved.text()).toBe(true);
  }
  const { rejoin } = tablet;
  const skipped = numberButton(page, ticketNumber, phone);
  await page.reload();
  await clickUntilVisible(
    page.getByRole("button", { name: rejoin.label }),
    skipped,
  );
  await skipped.click();
  const confirmation = page.getByRole("dialog", { name: rejoin.label });
  await expect(confirmation).toContainText(ticketNumber);
  await confirmation
    .getByRole("button", { exact: true, name: dialog.confirm })
    .click();
  await expect(
    page.getByRole("heading", { name: tablet.ticket.rejoinedTitle }),
  ).toBeVisible();
  await expect(
    page.getByText(ticketNumber, { exact: true }).visible(),
  ).toBeVisible();
});

test.describe("at a table", () => {
  // https://playwright.dev/docs/network#missing-network-events-and-service-workers
  test.use({ serviceWorkers: "block" });

  test("orders for the table, then takes a payment scanned with the guest's own phone", async ({
    page,
  }, testInfo) => {
    test.slow();

    await mockEmbeddedPayment(page);
    await page.route(`${API_URL}/api/ecpay/embedded/payment`, (route) =>
      route.fulfill({
        json: {
          threeDUrl: null,
          twqr: { qrCode: "twqr-code", redirectUrl: "https://example.com/" },
          unionPayUrl: null,
        },
        status: 201,
      }),
    );
    await pairTablet(
      page,
      owner,
      `E2E table ${testInfo.project.name}`,
      "order",
    );
    await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });
    const checkOut = async () => {
      const { menuPath, search } = await sitAtTable(page);
      await addLatteWithOatMilk(page, `${menuPath}${search}`);
      await page.goto(`${menuPath}/checkout${search}`);
    };
    const { placeOrder, invoice, payment } = order.checkout;
    const submit = page.getByRole("button", { name: placeOrder });

    await checkOut();
    await fillCashCheckout(page);
    await submit.click();
    await expect(
      page.getByRole("heading", { name: tablet.complete.cash.title }),
    ).toBeVisible();
    await expect(
      page.getByText(dineInLabel("1"), { exact: true }).visible(),
    ).toBeVisible();
    await page.getByRole("button", { name: tablet.complete.done }).click();
    await expect(homeTitle(page)).toBeVisible();

    await checkOut();
    await fillCustomer(page);
    await pickCarrier(page, invoice.none);
    await page.getByRole("radio", { name: payment.TWQR }).check();
    await submit.click();
    await page
      .getByRole("button", { name: order.complete.embeddedPayment.pay })
      .click();
    await expect(page.getByRole("img", { name: payment.TWQR })).toBeVisible();
    // 平板不是客人的手機，不能在平板上打開付款 App
    await expect(
      page.getByRole("link", { name: order.complete.embeddedPayment.openApp }),
    ).toHaveCount(0);

    await page.getByRole("button", { name: tablet.restart }).click();
    await expect(homeTitle(page)).toBeVisible();
    await page.goto(`${TABLET_PATH}/order/counter/${STORE.slug}/cart`);
    await expect(page.getByText("Oat milk")).toHaveCount(0);
  });
});

test("hands a payment on ECPay's page to the guest's phone and returns home once the tablet is left idle", async ({
  browser,
  page,
}, testInfo) => {
  test.slow();

  await pairTablet(
    page,
    owner,
    `E2E phone payment ${testInfo.project.name}`,
    "order",
  );
  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });
  const menuPath = `${TABLET_PATH}/order/counter/${STORE.slug}`;
  await addLatteWithOatMilk(page, menuPath);
  // 假時鐘清不掉安裝前就開始的計時器，要在開頁之前裝
  // https://playwright.dev/docs/clock#consistent-time-and-timers
  await page.clock.install();
  await page.goto(`${menuPath}/checkout`);

  const { invoice, payment, placeOrder } = order.checkout;
  await fillCustomer(page);
  await pickCarrier(page, invoice.none);
  await page.getByRole("radio", { name: payment.Jkopay }).check();
  await page.getByRole("button", { name: placeOrder }).click();
  const { phonePayment } = tablet.complete;
  const qrCode = page.getByRole("img", { name: phonePayment.qrCode });
  await expect(qrCode).toBeVisible();
  // 整頁跳到綠界的話，平板的閒置計時就停了
  expect(new URL(page.url()).pathname).toContain(TABLET_PATH);

  const phone = await browser.newPage();
  await phone.route(`${ECPAY_STAGE_URL}**`, (route) =>
    route.fulfill({ body: "", contentType: "text/html" }),
  );
  await phone.goto(
    await readQrCode(await qrCode.screenshot({ animations: "disabled" })),
  );
  expect(new URL(phone.url()).pathname).not.toContain(TABLET_PATH);
  await phone
    .getByRole("button", { name: order.complete.pending.retry })
    .click();
  await phone.waitForURL(`${ECPAY_STAGE_URL}**`);
  await phone.close();

  await page.clock.runFor(TABLET_IDLE_MS + TABLET_IDLE_COUNTDOWN_MS + 2_000);
  await expect(qrCode).toBeVisible();
  await page.clock.runFor(TABLET_PAYMENT_IDLE_MS);
  await expect(homeTitle(page)).toBeVisible();
});
