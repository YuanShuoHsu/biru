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
} from "../constants/tablet";
import order from "../messages/zh-TW/order.json";
import tablet from "../messages/zh-TW/tablet.json";
import waitlist from "../messages/zh-TW/waitlist.json";

import {
  API_URL,
  OWNER_STATE,
  STORE,
  addLatteWithOatMilk,
  clickUntilVisible,
} from "./fixtures";

const TABLET_PATH = "/zh-TW/tablet";
const TABLETS_URL = `${API_URL}/api/organizations/${STORE.slug}/tablets`;

const showsPairingCode = async (page: Page, show: () => Promise<unknown>) => {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === `${API_URL}/api/tablet-pairings`,
    ),
    show(),
  ]);
  const { code } = (await response.json()) as { code: string };
  await expect(
    page.getByRole("heading", { name: tablet.pairing.title }),
  ).toBeVisible();
  await expect(page.getByText(code, { exact: true })).toBeVisible();

  return code;
};

const homeTitle = (page: Page) =>
  page.getByRole("heading", { name: tablet.home.title });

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

const pairTablet = async (
  page: Page,
  name: string,
  purpose: "order" | "waitlist",
) => {
  const code = await showsPairingCode(page, () => page.goto(TABLET_PATH));
  await expect(
    page.getByRole("img", { name: tablet.pairing.qrCode }),
  ).toBeVisible();

  const approved = await owner.post(TABLETS_URL, {
    data: { code, name, purpose },
  });
  expect(approved.ok()).toBe(true);
  const { id } = (await approved.json()) as { id: string };

  return { code, id };
};

const openCheckout = async (page: Page) => {
  await page.goto(`${new URL(page.url()).pathname}/checkout`);
  await expect(
    page.getByRole("textbox", { name: order.checkout.customer.name.label }),
  ).toBeEditable();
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
    `E2E order ${testInfo.project.name}`,
    "order",
  );

  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(STORE.name, { exact: true })).toBeVisible();
  await modeButton(page, "counter").click();

  const menuPath = `${TABLET_PATH}/order/counter/${STORE.slug}`;
  await page.waitForURL(({ pathname }) => pathname === menuPath);
  await addLatteWithOatMilk(page, menuPath);
  await expect(
    page.getByRole("button", { name: order.sharedCart.create.title }),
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
  await page.getByRole("radio", { name: checkout.invoice.personal }).check();
  await page
    .getByRole("combobox", { name: checkout.invoice.carrierType.label })
    .click();
  await page.getByRole("option", { name: checkout.invoice.none }).click();
  await expect(page.getByRole("listbox", { includeHidden: true })).toBeHidden();
  await page.getByRole("radio", { name: checkout.payment.Cash }).check();
  await page.getByRole("button", { name: checkout.placeOrder }).click();

  await expect(
    page.getByRole("heading", { name: tablet.complete.cash.title }),
  ).toBeVisible();
  await expect(
    page.getByText(order.complete.pickupNumber, { exact: true }),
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
    page.getByText(order.complete.pickupNumber, { exact: true }),
  ).toBeHidden();

  const nextCode = await showsPairingCode(page, async () => {
    const revoked = await owner.delete(`${TABLETS_URL}/${id}`);
    expect(revoked.ok()).toBe(true);
  });
  expect(nextCode).not.toBe(code);
});

test("picks a table on the tablet and clears everything after it is left idle", async ({
  page,
}, testInfo) => {
  await pairTablet(page, `E2E idle ${testInfo.project.name}`, "order");
  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });

  const table = page.getByRole("button", {
    exact: true,
    name: order.mode.dineIn.tableNumber.value.replace("{tableNumber}", "1"),
  });
  await clickUntilVisible(modeButton(page, "dineIn"), table);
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

  await page.goto(`${menuPath}/cart?tableNumber=1&partySize=2`);
  await expect(
    page.getByText(order.mode.dineIn.tableNumber.label, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: partySize.label }),
  ).toHaveText(partySize.value.replace("{count}", "2"));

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

test("takes a waitlist number on the waitlist tablet", async ({
  page,
}, testInfo) => {
  await pairTablet(page, `E2E waitlist ${testInfo.project.name}`, "waitlist");
  await page.waitForURL(
    ({ pathname }) => pathname === `${TABLET_PATH}/waitlist/${STORE.slug}`,
    { timeout: 15_000 },
  );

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
    .fill(
      testInfo.project.name === "Mobile Chrome" ? "0911000001" : "0911000002",
    );
  await page.getByRole("button", { name: form.submit }).click();

  await expect(
    page.getByRole("heading", { name: tablet.ticket.title }),
  ).toBeVisible();
  await expect(page.getByText(/^A\d{3}$/)).toBeVisible();
  await page.getByRole("button", { name: tablet.ticket.done }).click();
  await expect(
    page.getByRole("textbox", { name: order.checkout.customer.name.label }),
  ).toHaveValue("");
});
