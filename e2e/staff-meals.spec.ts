import { randomUUID } from "node:crypto";

import { type APIResponse, expect, test as base } from "@playwright/test";

import common from "../messages/zh-TW/common.json";
import order from "../messages/zh-TW/order.json";

import {
  API_URL,
  PLATFORM_ADMIN_STATE,
  clickUntilVisible,
  fillCustomer,
} from "./fixtures";
import { addToCart, localized, openMenuItem } from "./menuItems";
import { type StoreFixture, createStore } from "./stores";

const HOUR = 60 * 60 * 1000;

const { cart, checkout, staffBenefitUsed } = order;

const FREE_DRINK = cart.staffMeal.applied.replace("{amount}", "$100");

const jsonOf = async <T>(response: APIResponse) => {
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as T;
};

interface StaffStore extends StoreFixture {
  itemName: string;
}

// 店主自己是排了 4 小時班、打了卡的員工，當天有一杯免費飲料
const test = base.extend<{ store: StaffStore }>({
  storageState: PLATFORM_ADMIN_STATE,
  store: async ({ playwright }, provide) => {
    const store = await createStore(playwright, {
      openingHours: "Mo-Su 00:00-00:00",
    });
    const { request, slug } = store;
    const storeUrl = `${API_URL}/api/organizations/${slug}`;
    const attendanceUrl = `${storeUrl}/attendance`;
    const position = { latitude: 25.0427, longitude: 121.5119 };

    await jsonOf(
      await request.put(`${storeUrl}/tax-registration`, {
        data: {
          taxDeregisteredOn: null,
          taxId: "04595257",
          taxResumedOn: null,
          taxSuspendedFrom: null,
        },
      }),
    );

    const itemName = `E2E ${randomUUID().slice(0, 8)}`;
    const { id: sectionId } = await store.send<{ id: string }>(
      "post",
      "/catalog/sections",
      { name: localized(`${itemName} section`), staffBenefit: "drink" },
    );
    const { id: catalogItemId } = await store.send<{ id: string }>(
      "post",
      `/catalog/sections/${sectionId}/items`,
      { name: localized(itemName) },
    );
    await store.send("post", `/organizations/${slug}/menu-items`, {
      catalogItemId,
      offer: { price: "100" },
    });

    await jsonOf(
      await request.put(`${attendanceUrl}/settings`, {
        data: {
          ...position,
          allowedIps: ["127.0.0.1", "::1"],
          graceMinutes: 0,
          overtimeExtensionPeriods: [],
          paydayNextMonth: false,
          radiusMeters: 100,
        },
      }),
    );
    const { user } = await jsonOf<{ user: { id: string } }>(
      await request.get(`${API_URL}/api/auth/get-session`),
    );
    const { id: employeeId } = await jsonOf<{ id: string }>(
      await request.put(`${attendanceUrl}/employees`, {
        data: {
          birthDate: "1995-01-01",
          childcareReductionPeriods: [],
          hiredAt: "2026-01-01T00:00:00+08:00",
          indigenousHolidays: [],
          legalStatus: "national",
          nursingPeriods: [],
          pregnancyPeriods: [],
          studentVacations: [],
          userId: user.id,
          workPermits: [],
        },
      }),
    );
    const startsAt = Date.now();
    const [shift] = await jsonOf<{ id: string }[]>(
      await request.post(`${attendanceUrl}/shifts`, {
        data: {
          shifts: [
            {
              dayKind: "workday",
              employeeId,
              endsAt: new Date(startsAt + 4 * HOUR).toISOString(),
              startsAt: new Date(startsAt).toISOString(),
            },
          ],
        },
      }),
    );
    await jsonOf(
      await request.post(`${attendanceUrl}/punch`, {
        data: {
          ...position,
          accuracy: 10,
          action: "clockIn",
          idempotencyKey: randomUUID(),
          locatedAt: new Date().toISOString(),
          shiftId: shift.id,
        },
      }),
    );

    await provide({ ...store, itemName });
    await store.remove();
  },
});

test("agrees to sign the meal roster, withdraws, then orders the free staff drink", async ({
  page,
  store: { itemName, request, slug },
}) => {
  test.slow();

  const storeUrl = `${API_URL}/api/organizations/${slug}`;
  const counterPath = `/zh-TW/order/counter/${slug}`;
  const { token } = await jsonOf<{ token: string }>(
    await request.get(`${storeUrl}/order-modes/counter/token`),
  );
  await page.goto(
    `${storeUrl}/order-qr?${new URLSearchParams({ mode: "counter", modeToken: token })}`,
  );
  await page.waitForURL(({ pathname }) =>
    pathname.endsWith(`/counter/${slug}`),
  );
  await page.goto(counterPath);
  await openMenuItem(page, itemName);
  await addToCart(page, itemName);
  await page.goto(`${counterPath}/cart`);

  const agree = page.getByRole("button", { name: cart.staffMeal.agree });
  const withdraw = page.getByRole("button", { name: cart.staffMeal.withdraw });
  const freeDrink = page.getByText(FREE_DRINK).visible();
  const discountedTotal = page.getByRole("button", {
    name: new RegExp(`^${common.total}.*\\D85$`),
  });

  await test.step("the drink is only 15% off until the employee agrees", async () => {
    await expect(
      page.getByText(cart.staffMeal.mealSignatureRequired).visible(),
    ).toBeVisible();
    await expect(discountedTotal).toBeVisible();

    await clickUntilVisible(agree, withdraw);
    await expect(freeDrink.first()).toBeVisible();
    await expect(
      page.getByText("$0", { exact: true }).visible().first(),
    ).toBeVisible();

    await clickUntilVisible(withdraw, agree);
    await expect(discountedTotal).toBeVisible();
    await clickUntilVisible(agree, withdraw);
  });

  await page.goto(`${counterPath}/checkout`);
  await expect(freeDrink.first()).toBeVisible();
  await fillCustomer(page);
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === `${storeUrl}/orders`,
    ),
    page.getByRole("button", { name: checkout.placeOrder }).click(),
  ]);
  expect(response.ok(), await response.text()).toBe(true);
  const { id, orderStatus, total } = (await response.json()) as {
    id: string;
    orderStatus: string;
    total: string;
  };
  expect({ orderStatus, total: Number(total) }).toEqual({
    orderStatus: "OrderProcessing",
    total: 0,
  });

  await page.waitForURL(
    ({ pathname }) => pathname === `${counterPath}/complete`,
  );
  await expect(
    page
      .getByText(staffBenefitUsed.drink.replace("{amount}", "$100"))
      .visible(),
  ).toBeVisible();

  // 有未完成訂單的門市不能停業
  for (const status of ["OrderPickupAvailable", "OrderDelivered"])
    await jsonOf(
      await request.patch(`${storeUrl}/orders/transitions/${status}`, {
        data: { orderIds: [id] },
      }),
    );
});
