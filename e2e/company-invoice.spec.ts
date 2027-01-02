import { expect, test } from "@playwright/test";

import order from "../messages/zh-TW/order.json";

import {
  COUNTER_PATH,
  MENU_PATH,
  addLatteWithOatMilk,
  fillCustomer,
  infoRow,
  placeOrder,
  startCounterCheckout,
} from "./fixtures";

const BUSINESS_NUMBER = "12345675";
const COMPANY = {
  address: "桃園市大園區中正東路一段1號",
  name: "範例咖啡有限公司",
  representativeName: "王小明",
};

test("shows progress until the company lookup fills in the invoice", async ({
  page,
}) => {
  const { invoice } = order.checkout;
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route(`**/api/gcis/${BUSINESS_NUMBER}`, async (route) => {
    await released;
    await route.fulfill({ json: COMPANY });
  });
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/checkout`);

  const identifier = page.getByRole("textbox", {
    name: invoice.customerIdentifier.label,
  });
  await expect(async () => {
    await page.getByRole("radio", { name: invoice.company }).check();
    await expect(identifier).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await identifier.fill(BUSINESS_NUMBER);
  await expect(page.getByRole("progressbar")).toBeVisible();

  release();

  await expect(
    page.getByRole("textbox", { name: invoice.customerName }),
  ).toHaveValue(COMPANY.name);
  await expect(
    page.getByRole("textbox", { name: invoice.customerAddr }),
  ).toHaveValue(COMPANY.address);
  await expect(page.getByRole("progressbar")).toBeHidden();
});

for (const status of [404, 503])
  test(`asks to check a company typed in when the lookup answers ${status}`, async ({
    page,
  }) => {
    const { invoice, payment } = order.checkout;
    const message = "請手動填寫名稱與地址";
    await page.route(`**/api/gcis/${BUSINESS_NUMBER}`, (route) =>
      route.fulfill({ json: { message }, status }),
    );
    let orders = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/orders"))
        orders += 1;
    });
    await startCounterCheckout(page);
    await fillCustomer(page);
    await page.getByRole("radio", { name: invoice.company }).check();
    const hint = invoice.customerIdentifier.hint.replace(
      "{personal}",
      invoice.personal,
    );
    await expect(page.getByText(hint)).toBeVisible();
    await page
      .getByRole("textbox", { name: invoice.customerIdentifier.label })
      .fill(BUSINESS_NUMBER);
    await expect(
      page.getByText(status === 404 ? `${message} ${hint}` : message, {
        exact: true,
      }),
    ).toBeVisible();
    const name = page.getByRole("textbox", { name: invoice.customerName });
    await expect(name).toBeEditable();
    await name.fill("範例咖啡");
    await page
      .getByRole("textbox", { name: invoice.customerAddr })
      .fill(COMPANY.address);
    await page.getByRole("radio", { name: payment.Cash }).check();

    const confirmation = page.getByRole("dialog", {
      name: invoice.confirmCompany.title,
    });
    const submit = page.getByRole("button", {
      name: order.checkout.placeOrder,
    });
    await submit.click();
    await expect(
      confirmation.getByRole("textbox", { name: invoice.customerName }),
    ).toHaveValue("範例咖啡");
    await confirmation
      .getByRole("button", { name: invoice.confirmCompany.back })
      .click();
    await expect(confirmation).toBeHidden();
    expect(orders).toBe(0);

    await name.fill(COMPANY.name);
    await submit.click();
    await expect(
      confirmation.getByRole("textbox", { name: invoice.customerName }),
    ).toHaveValue(COMPANY.name);
    await confirmation
      .getByRole("button", { name: invoice.confirmCompany.confirm })
      .click();
    await page.waitForURL(
      ({ pathname }) => pathname === `${COUNTER_PATH}/complete`,
    );
    await expect(infoRow(page, invoice.customerName)).toContainText(
      COMPANY.name,
    );
    expect(orders).toBe(1);
  });

test("does not ask to check a company found by the lookup", async ({
  page,
}) => {
  const { invoice, payment } = order.checkout;
  await page.route(`**/api/gcis/${BUSINESS_NUMBER}`, (route) =>
    route.fulfill({ json: COMPANY }),
  );
  await startCounterCheckout(page);
  await fillCustomer(page);
  await page.getByRole("radio", { name: invoice.company }).check();
  await page
    .getByRole("textbox", { name: invoice.customerIdentifier.label })
    .fill(BUSINESS_NUMBER);
  await expect(
    page.getByRole("textbox", { name: invoice.customerName }),
  ).toHaveValue(COMPANY.name);
  await page.getByRole("radio", { name: payment.Cash }).check();
  await placeOrder(page, COUNTER_PATH);
});
