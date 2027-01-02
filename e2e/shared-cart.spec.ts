import {
  type Browser,
  type Page,
  type PlaywrightWorkerArgs,
  type Request,
  expect,
  test,
} from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import common from "../messages/zh-TW/common.json";
import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";

import { ECPAY_STAGE_URL } from "./embeddedPayment";
import {
  API_URL,
  CANCELLATION_URL,
  COUNTER_PATH,
  DINE_IN_PATH,
  MENU_PATH,
  addLatteWithOatMilk,
  clickUntilVisible,
  dineInLabel,
  enterDineIn,
  fillCustomer,
  pickCarrier,
  pickTomorrow,
  placeOrder,
  scanOrderQr,
  skipPaymentCheck,
  submitCashCheckout,
} from "./fixtures";
import { addToCart, createMenuItem, newAdmin, openMenuItem } from "./menuItems";

const { sharedCart } = order;

// https://playwright.dev/docs/network#missing-network-events-and-service-workers
test.use({ serviceWorkers: "block" });

const submitDialog = async (page: Page, title: string, confirm: string) => {
  const target = page.getByRole("dialog", { name: title });
  await target.getByRole("button", { name: confirm, exact: true }).click();
  await expect(target).toBeHidden();
};

const openSharedCartMenu = async (page: Page, title: string) => {
  const item = page.getByRole("menuitem", { name: title });
  await clickUntilVisible(
    page.getByRole("button", { name: sharedCart.label, exact: true }),
    item,
  );
  await item.click();
  await expect(page.getByRole("dialog", { name: title })).toBeVisible();
};

const startSharedCart = async (page: Page) => {
  await openSharedCartMenu(page, sharedCart.create.title);
  const [created] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/shared-carts"),
    ),
    submitDialog(page, sharedCart.create.title, sharedCart.create.confirm),
  ]);
  const { code } = (await created.json()) as { code: string };

  return code;
};

const newGuest = async (browser: Browser) =>
  (await browser.newContext()).newPage();

const requestToJoin = async (guest: Page, code: string) => {
  await guest.goto(`${MENU_PATH}?sharedCartCode=${code}`);
  await submitDialog(guest, sharedCart.join.title, sharedCart.join.confirm);
};

const approve = (host: Page) =>
  host
    .getByRole("button", { name: sharedCart.requests.approve, exact: true })
    .click();

// 收合的購物車抽屜也留在頁面上，內容和購物車頁一樣
const shownText = (page: Page, text: string) => page.getByText(text).visible();

const sharedCartCard = (page: Page) =>
  page.getByRole("region", { name: sharedCart.label, exact: true });

const shownCode = (page: Page, code: string) =>
  page
    .getByText(sharedCart.code.current.replace("{code}", code), { exact: true })
    .visible();

// 購物車裡這個品項的那一列
const itemRow = (page: Page, name: string) =>
  page
    .getByRole("listitem")
    .filter({ has: page.getByRole("textbox", { name: common.quantity }) })
    .filter({ hasText: name });

const quantityOf = (page: Page, name: string) =>
  itemRow(page, name).getByRole("textbox", { name: common.quantity });

const subtotalRegion = (page: Page, total: number) =>
  page.getByRole("region", {
    name: new RegExp(`^${common.total}.*${total}$`),
  });

// 兩個人都在同一張單的購物車頁，各點一項
const orderTogether = async (
  browser: Browser,
  playwright: PlaywrightWorkerArgs["playwright"],
  host: Page,
) => {
  const admin = await newAdmin(playwright);
  const hostItem = await createMenuItem(admin, { offer: { price: "100" } });
  const guestItem = await createMenuItem(admin, { offer: { price: "50" } });
  await admin.dispose();

  await host.goto(MENU_PATH);
  const code = await startSharedCart(host);
  await openMenuItem(host, hostItem.name);
  await addToCart(host, hostItem.name);
  await host.goto(`${MENU_PATH}/cart`);

  const guest = await newGuest(browser);
  await requestToJoin(guest, code);
  await approve(host);
  await expect(sharedCartCard(guest)).toBeVisible();
  await openMenuItem(guest, guestItem.name);
  await addToCart(guest, guestItem.name);
  await guest.goto(`${MENU_PATH}/cart`);

  return { guest, guestItem: guestItem.name, hostItem: hostItem.name };
};

test("tells a guest when they are removed but not when they leave", async ({
  browser,
  page: host,
}) => {
  await host.goto(MENU_PATH);
  const code = await startSharedCart(host);

  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await guest.goto(`${MENU_PATH}?sharedCartCode=${code}`);
  await submitDialog(guest, sharedCart.join.title, sharedCart.join.confirm);

  await expect(
    host.getByText(sharedCart.requests.pending.replace("{count}", "1")),
  ).toBeVisible();
  await host
    .getByRole("alert")
    .getByRole("link", { name: order.cart.view })
    .click();
  await host.waitForURL(`${MENU_PATH}/cart`);
  await host
    .getByRole("button", { name: sharedCart.requests.approve, exact: true })
    .click();

  await expect(sharedCartCard(guest)).toBeVisible();
  await host
    .getByRole("button", { name: sharedCart.participants.remove })
    .click();
  await submitDialog(host, sharedCart.participants.remove, dialog.confirm);

  const removed = guest.getByText(sharedCart.notice.removed);
  await expect(removed).toBeVisible();

  await sharedCartCard(host)
    .getByRole("button", { name: sharedCart.more })
    .click();
  await host.getByRole("menuitem", { name: sharedCart.leave.title }).click();
  await submitDialog(host, sharedCart.leave.title, dialog.confirm);
  await expect(
    host.getByRole("button", { name: sharedCart.label, exact: true }),
  ).toBeVisible();
  await expect(host.getByText(sharedCart.notice.removed)).toBeHidden();

  await guestContext.close();
});

test("counts the shared cart on the menu section tabs", async ({
  page,
  playwright,
}) => {
  const admin = await newAdmin(playwright);
  const item = await createMenuItem(admin, { offer: { price: "100" } });
  await admin.dispose();

  await page.goto(MENU_PATH);
  await startSharedCart(page);
  await openMenuItem(page, item.name);
  await addToCart(page, item.name);

  await expect(page.getByRole("tab", { name: item.name })).toHaveText(
    `${item.name} section1`,
  );
  await expect(
    page.getByRole("button", { name: appBar.cart, exact: true }),
  ).toHaveText("1");
});

test("orders from the shared cart at the table the party moved to", async ({
  page,
}) => {
  const { search } = await enterDineIn(page, "dineIn");
  const code = await startSharedCart(page);
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);

  const moved = await enterDineIn(page, "dineInOther");
  await page.goto(`${DINE_IN_PATH}/cart${moved.search}`);
  await expect(shownCode(page, code)).toBeVisible();
  await page.getByRole("button", { name: order.cart.next }).click();
  await page.waitForURL(
    ({ pathname }) => pathname === `${DINE_IN_PATH}/checkout`,
  );
  await submitCashCheckout(page, DINE_IN_PATH);

  await expect(
    page.getByText(dineInLabel(moved.tableNumber), { exact: true }).visible(),
  ).toBeVisible();
});

test("asks for no payment method or invoice when a coupon covers a shared cart", async ({
  page,
  playwright,
}) => {
  const code = `E2E${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const admin = await newAdmin(playwright);
  const item = await createMenuItem(admin, { offer: { price: "50" } });
  await admin.send("post", "/coupons", {
    code,
    discountType: "fixed",
    discountValue: 50,
  });
  await admin.dispose();

  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  await startSharedCart(page);
  await openMenuItem(page, item.name);
  await addToCart(page, item.name);
  await page.goto(`${COUNTER_PATH}/cart`);
  await page.getByRole("button", { name: order.cart.next }).click();
  await page.waitForURL(`${COUNTER_PATH}/checkout`);

  const payment = page.getByRole("radiogroup", {
    name: order.checkout.paymentMethod,
  });
  await expect(payment).toBeVisible();
  const coupon = page.getByRole("combobox", {
    name: new RegExp(`^${order.checkout.coupon.label}`),
  });
  await coupon.fill(code);
  await coupon.press("Enter");
  await expect(payment).toBeHidden();
  await expect(
    page.getByRole("radio", { name: order.checkout.invoice.personal }),
  ).toBeHidden();

  await fillCustomer(page);
  await placeOrder(page, COUNTER_PATH);
});

test("opens the order from a shared cart when its first response is lost", async ({
  page,
}) => {
  const { search } = await enterDineIn(page, "dineIn");
  await startSharedCart(page);
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);

  const orderIds: string[] = [];
  await page.route("**/api/organizations/*/orders", async (route) => {
    const response = await route.fetch();
    const { id } = (await response.json()) as { id: string };
    orderIds.push(id);
    if (orderIds.length === 1) return route.abort();
    return route.fulfill({ response });
  });

  await page.goto(`${DINE_IN_PATH}/cart${search}`);
  await page.getByRole("button", { name: order.cart.next }).click();
  await page.waitForURL(
    ({ pathname }) => pathname === `${DINE_IN_PATH}/checkout`,
  );
  await submitCashCheckout(page, DINE_IN_PATH);

  expect(orderIds).toHaveLength(2);
  expect(orderIds[1]).toBe(orderIds[0]);
});

test("puts items in the personal cart while in another order mode", async ({
  page,
}) => {
  await enterDineIn(page, "dineIn");
  const code = await startSharedCart(page);

  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  const otherMode = page
    .getByText(
      sharedCart.otherMode
        .replace("{mode}", order.mode.dineIn.label)
        .replace("{code}", code),
    )
    .visible();
  await expect(otherMode).toBeVisible();

  await addLatteWithOatMilk(page, COUNTER_PATH);
  await page.goto(`${COUNTER_PATH}/cart`);
  await expect(otherMode).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: new RegExp(`^${common.total}`) })
      .getByText("Oat milk"),
  ).toBeVisible();
});

test("joins with the code, is turned down, then cancels and joins with the new code", async ({
  browser,
  page: host,
}) => {
  test.slow();

  await host.goto(MENU_PATH);
  const code = await startSharedCart(host);
  await host.goto(`${MENU_PATH}/cart`);

  const guest = await newGuest(browser);
  await guest.goto(MENU_PATH);
  const joinDialog = guest.getByRole("dialog", { name: sharedCart.join.title });
  const join = async (value: string) => {
    if (!(await joinDialog.isVisible()))
      await openSharedCartMenu(guest, sharedCart.join.title);
    await joinDialog
      .getByRole("textbox", { name: sharedCart.code.label })
      .fill(value);
    await joinDialog
      .getByRole("button", { name: sharedCart.join.confirm })
      .click();
  };
  const reject = host.getByRole("button", {
    exact: true,
    name: sharedCart.requests.reject,
  });

  await join(code);
  await expect(joinDialog).toBeHidden();
  await reject.click();
  await expect(guest.getByText(sharedCart.notice.requestEnded)).toBeVisible();
  // 拒絕後單號換新，被拒絕的人不能再用舊單號
  const shown = host.getByText(/^單號 \d{4}$/).visible();
  await expect(shown).not.toHaveText(
    sharedCart.code.current.replace("{code}", code),
  );
  const nextCode = ((await shown.textContent()) ?? "").slice(-4);
  await expect(
    shownText(host, sharedCart.codeChanged.replace("{code}", nextCode)),
  ).toBeVisible();

  await join(code);
  await expect(
    joinDialog.getByText("找不到這張共享點餐單，請確認單號與點餐模式"),
  ).toBeVisible();
  await joinDialog
    .getByRole("textbox", { name: sharedCart.code.label })
    .fill(nextCode);
  await joinDialog
    .getByRole("button", { name: sharedCart.join.confirm })
    .click();
  await expect(joinDialog).toBeHidden();
  await expect(reject).toBeVisible();

  await guest.getByRole("button", { name: sharedCart.cancelRequest }).click();
  await expect(reject).toBeHidden();
  await expect(shownCode(host, nextCode)).toBeVisible();

  await join(nextCode);
  await approve(host);
  await expect(sharedCartCard(guest)).toBeVisible();

  await guest.context().close();
});

test("everyone sees and changes the same items", async ({
  browser,
  page: host,
  playwright,
}) => {
  test.slow();

  const { guest, guestItem, hostItem } = await orderTogether(
    browser,
    playwright,
    host,
  );
  for (const page of [host, guest]) {
    await expect(itemRow(page, hostItem)).toBeVisible();
    await expect(itemRow(page, guestItem)).toBeVisible();
    await expect(subtotalRegion(page, 150)).toBeVisible();
  }

  await itemRow(host, guestItem)
    .getByRole("button", { name: common.increase })
    .click();
  await expect(quantityOf(guest, guestItem)).toHaveValue("2");
  await expect(subtotalRegion(guest, 200)).toBeVisible();

  await itemRow(guest, hostItem)
    .getByRole("button", { name: common.delete })
    .click();
  await expect(itemRow(host, hostItem)).toBeHidden();
  await expect(subtotalRegion(host, 100)).toBeVisible();

  await guest.context().close();
});

test("checks out the shared cart from the menu page and the cart drawer", async ({
  page,
}) => {
  await page.goto(MENU_PATH);
  await startSharedCart(page);
  const next = page.getByRole("button", { name: order.cart.next });
  await expect(next).toBeDisabled();
  await addLatteWithOatMilk(page);

  const telephone = page.getByRole("textbox", {
    name: order.checkout.customer.telephone.label,
  });
  await next.click();
  await page.waitForURL(`${MENU_PATH}/checkout`);
  await expect(telephone).toBeEditable();

  await page.goto(MENU_PATH);
  const drawer = page.getByRole("dialog").filter({
    has: page.getByRole("heading", { name: order.cart.title }),
  });
  await clickUntilVisible(
    page.getByRole("button", { name: appBar.cart, exact: true }),
    drawer,
  );
  await drawer.getByRole("button", { name: order.cart.next }).click();
  await page.waitForURL(`${MENU_PATH}/checkout`);
  await expect(drawer).toBeHidden();
  await expect(telephone).toBeEditable();
});

test("only one person checks out at a time", async ({
  browser,
  page: host,
  playwright,
}) => {
  test.slow();

  const { guest, guestItem, hostItem } = await orderTogether(
    browser,
    playwright,
    host,
  );
  const guestNext = guest.getByRole("button", { name: order.cart.next });
  await expect(guestNext).toBeEnabled();
  await host.getByRole("button", { name: order.cart.next }).click();
  await host.waitForURL(`${MENU_PATH}/checkout`);

  const locked = shownText(
    guest,
    sharedCart.checkoutLocked.replace("{nickname} ", ""),
  );
  await expect(locked).toBeVisible();
  await expect(guestNext).toBeDisabled();
  await expect(quantityOf(guest, guestItem)).toBeDisabled();

  // 結帳頁載入完才會在離開時解除鎖定
  await expect(
    host.getByRole("textbox", {
      name: order.checkout.customer.telephone.label,
    }),
  ).toBeEditable();
  const [released] = await Promise.all([
    host.waitForResponse(
      (response) =>
        response.request().method() === "DELETE" &&
        response.url().endsWith("/checkout"),
    ),
    host.getByRole("button", { name: order.checkout.back }).click(),
  ]);
  expect(released.ok()).toBe(true);
  await expect(locked).toBeHidden();
  await expect(guestNext).toBeEnabled();
  await itemRow(guest, guestItem)
    .getByRole("button", { name: common.increase })
    .click();
  await expect(quantityOf(host, guestItem)).toHaveValue("2");
  await expect(itemRow(host, hostItem)).toBeVisible();

  await guest.context().close();
});

const payWithJkopay = async (host: Page) => {
  await host.getByRole("button", { name: order.cart.next }).click();
  await host.waitForURL(`${MENU_PATH}/checkout`);
  await fillCustomer(host);
  await pickTomorrow(host);
  await pickCarrier(host, order.checkout.invoice.none);
  await host
    .getByRole("radio", { name: order.checkout.payment.Jkopay })
    .check();
  await host.route(`${ECPAY_STAGE_URL}**`, (route) =>
    route.fulfill({ body: "", contentType: "text/html" }),
  );
  const [checkout] = await Promise.all([
    host.waitForRequest(
      (request) =>
        request.method() === "POST" && request.url() === `${API_URL}/api/ecpay`,
    ),
    host.getByRole("button", { name: order.checkout.placeOrder }).click(),
  ]);
  await host.waitForURL(`${ECPAY_STAGE_URL}**`);

  return (checkout.postDataJSON() as { returnUrl: string }).returnUrl;
};

test("tells the others who is paying, and brings the items back when the payer returns to the menu", async ({
  browser,
  page: host,
  playwright,
}) => {
  test.slow();

  const { guest, guestItem, hostItem } = await orderTogether(
    browser,
    playwright,
    host,
  );
  const paying = shownText(guest, sharedCart.paying.replace("{nickname} ", ""));

  const openedBefore = await host.context().newPage();
  await openedBefore.goto(`${MENU_PATH}/cart`);
  const cancellations: string[] = [];
  openedBefore.on("request", (request) => {
    if (request.url().includes("/cancellation?"))
      cancellations.push(request.url());
  });

  await host.bringToFront();
  const returnUrl = await payWithJkopay(host);

  await expect(paying).toBeVisible();
  await expect(itemRow(guest, hostItem)).toBeHidden();

  await openedBefore.bringToFront();
  await expect(
    shownText(openedBefore, sharedCart.confirmingPayment),
  ).toBeVisible();
  await host.bringToFront();

  await skipPaymentCheck(host);
  await host.goto(returnUrl);
  await host.getByRole("button", { name: order.cart.back }).click();
  await expect(shownText(host, sharedCart.unpaidReturned)).toBeVisible({
    timeout: 15_000,
  });

  await expect(paying).toBeHidden();
  await expect(itemRow(guest, hostItem)).toBeVisible();
  await expect(itemRow(guest, guestItem)).toBeVisible();
  await expect(itemRow(openedBefore, hostItem)).toBeVisible();
  expect(cancellations).toEqual([]);

  await guest.context().close();
});

test("keeps the items out until the payment result is known, and opens the order once it is paid", async ({
  browser,
  page: host,
  playwright,
}) => {
  test.slow();

  const { guest, hostItem } = await orderTogether(browser, playwright, host);
  const paying = shownText(guest, sharedCart.paying.replace("{nickname} ", ""));
  const returnUrl = await payWithJkopay(host);

  await host.route(CANCELLATION_URL, (route) => route.fulfill({ status: 503 }));
  await host.goto(`${MENU_PATH}/cart`);
  await expect(shownText(host, sharedCart.confirmingPayment)).toBeVisible();
  await expect(itemRow(host, hostItem)).toBeHidden();
  await expect(paying).toBeVisible();

  const { pathname } = new URL(returnUrl);
  await host.unroute(CANCELLATION_URL);
  await host.route(CANCELLATION_URL, async (route) => {
    const receipt = await host.request.get(
      route.request().url().replace("/cancellation?", "?"),
    );
    await route.fulfill({
      json: { ...(await receipt.json()), orderStatus: "OrderProcessing" },
    });
  });
  await host.reload();
  await host.waitForURL((url) => url.pathname === pathname);
  await expect(paying).toBeVisible();

  await guest.context().close();
});

test("brings the personal cart along and retries what could not come", async ({
  page,
  playwright,
}) => {
  test.slow();

  const admin = await newAdmin(playwright);
  const available = await createMenuItem(admin, { offer: { price: "100" } });
  const soldOut = await createMenuItem(admin, { offer: { price: "50" } });
  const setAvailability = (availability: "InStock" | "SoldOut") =>
    admin.send("patch", `/offers/${soldOut.offerId}/availability`, {
      availability,
    });

  await page.goto(MENU_PATH);
  for (const { name } of [available, soldOut]) {
    await openMenuItem(page, name);
    await addToCart(page, name);
  }
  await setAvailability("SoldOut");
  await startSharedCart(page);
  await expect(
    page.getByText(
      sharedCart.carryOver.failed
        .replace("{count}", "1")
        .replace("{names}", soldOut.name),
    ),
  ).toBeVisible();

  await page.goto(`${MENU_PATH}/cart`);
  await expect(itemRow(page, available.name)).toBeVisible();
  await expect(subtotalRegion(page, 100)).toBeVisible();
  await expect(shownText(page, sharedCart.carryOver.leftover)).toBeVisible();

  await setAvailability("InStock");
  await page.getByRole("button", { name: sharedCart.carryOver.retry }).click();
  await expect(
    page.getByText(sharedCart.itemAdded.replace("{name}", soldOut.name)),
  ).toBeVisible();
  await expect(itemRow(page, soldOut.name)).toBeVisible();
  await expect(subtotalRegion(page, 150)).toBeVisible();
  await expect(shownText(page, sharedCart.carryOver.leftover)).toBeHidden();

  await admin.dispose();
});

test("removes an item that sold out after it was added", async ({
  page,
  playwright,
}) => {
  const admin = await newAdmin(playwright);
  const { name, offerId } = await createMenuItem(admin, {
    offer: { price: "100" },
  });

  await page.goto(MENU_PATH);
  await startSharedCart(page);
  await openMenuItem(page, name);
  await addToCart(page, name);
  await admin.send("patch", `/offers/${offerId}/availability`, {
    availability: "SoldOut",
  });
  await page.goto(`${MENU_PATH}/cart`);

  const row = page.getByRole("listitem").filter({ hasText: name });
  await expect(row.getByText(common.soldOut, { exact: true })).toBeVisible();
  await row.getByRole("button", { name: common.delete }).click();
  await expect(row).toBeHidden();

  await admin.dispose();
});

test("changes the nickname and avatar, and shares the link", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const copied: string[] = [];
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text: string) => copied.push(text) },
    });
    Object.assign(window, { copied });
  });
  await page.goto(MENU_PATH);
  const code = await startSharedCart(page);
  await expect(shownCode(page, code)).toBeVisible();
  await page.goto(`${MENU_PATH}/cart`);

  const profile = page.getByRole("dialog", { name: sharedCart.profile.title });
  await clickUntilVisible(
    page.getByRole("button", { name: sharedCart.profile.title }),
    profile,
  );
  await profile
    .getByRole("textbox", { name: sharedCart.nickname.label })
    .fill("小明");
  // 頭像是隨機的，抽到熊貓時再按一次會取消選取
  const panda = profile.getByRole("button", { name: sharedCart.avatars.panda });
  if ((await panda.getAttribute("aria-pressed")) !== "true")
    await panda.click();
  await expect(panda).toHaveAttribute("aria-pressed", "true");
  await profile
    .getByRole("button", { name: sharedCart.profile.confirm })
    .click();
  await expect(profile).toBeHidden();
  const me = page.getByRole("listitem").filter({ hasText: "小明" });
  await expect(me).toContainText("🐼");
  await expect(sharedCartCard(page)).toContainText("小明");

  const anonymousPanda = new RegExp(`^匿名${sharedCart.avatars.panda}$`);
  const nickname = profile.getByRole("textbox", {
    name: sharedCart.nickname.label,
  });
  await page.getByRole("button", { name: sharedCart.profile.title }).click();
  await nickname.fill("");
  await profile
    .getByRole("button", { name: sharedCart.profile.confirm })
    .click();
  await expect(profile).toBeHidden();
  await expect(sharedCartCard(page).getByText(anonymousPanda)).toBeVisible();
  await expect(
    page.getByText(
      sharedCart.profile.success.replace(
        "{nickname}",
        `匿名${sharedCart.avatars.panda}`,
      ),
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: sharedCart.profile.title }).click();
  await expect(nickname).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(profile).toBeHidden();

  await page
    .getByRole("button", { exact: true, name: sharedCart.share.title })
    .click();
  const share = page.getByRole("dialog", { name: sharedCart.share.title });
  await expect(
    share.getByText(sharedCart.code.current.replace("{code}", code)),
  ).toBeVisible();
  await expect(
    share.getByRole("img", { name: sharedCart.share.qrCodeTitle }),
  ).toBeVisible();
  const link = await share
    .getByRole("textbox", { name: sharedCart.share.link })
    .inputValue();
  expect(new URL(link).searchParams.get("sharedCartCode")).toBe(code);
  await share.getByRole("button", { name: sharedCart.share.copy }).click();
  await expect(page.getByText(sharedCart.share.copied)).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { copied: string[] }).copied,
    ),
  ).toEqual([link]);
});

test("keeps renewing the checkout lock after a renewal gets no response", async ({
  page,
  playwright,
}) => {
  const admin = await newAdmin(playwright);
  const item = await createMenuItem(admin, { offer: { price: "100" } });
  await admin.dispose();

  await page.clock.install();
  await page.goto(MENU_PATH);
  await startSharedCart(page);
  await openMenuItem(page, item.name);
  await addToCart(page, item.name);
  await page.goto(`${MENU_PATH}/cart`);
  await page.getByRole("button", { name: order.cart.next }).click();
  await page.waitForURL(`${MENU_PATH}/checkout`);
  await expect(
    page.getByRole("textbox", { name: order.checkout.customer.name.label }),
  ).toBeEditable();

  const isRenewal = (request: Request) =>
    request.method() === "POST" &&
    request.url().endsWith("/shared-carts/current/checkout");
  await page.route("**/shared-carts/current/checkout", (route) =>
    route.abort(),
  );
  await Promise.all([
    page.waitForRequest(isRenewal),
    page.clock.runFor(31_000),
  ]);
  await page.unroute("**/shared-carts/current/checkout");

  const [renewed] = await Promise.all([
    page.waitForResponse((response) => isRenewal(response.request())),
    page.clock.runFor(31_000),
  ]);
  expect(renewed.ok()).toBe(true);
});
