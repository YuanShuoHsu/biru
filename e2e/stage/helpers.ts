import {
  type BrowserContext,
  type Locator,
  type Page,
  expect,
} from "@playwright/test";

export const TEST_CARD = {
  cvv: "222",
  // 綠界只收英文字母，有數字會被擋下
  holder: "TEST CARD",
  number: "4311952222222222",
  otp: "1234",
};

export const taipeiParts = (time: number) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      month: "2-digit",
      timeZone: "Asia/Taipei",
      year: "numeric",
    })
      .formatToParts(time)
      .map(({ type, value }) => [type, value]),
  );

// https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation
// 不用 extraHTTPHeaders：它會把密鑰一起送到綠界與 API
export const passDeploymentProtection = async (
  context: BrowserContext,
  baseURL: string,
) => {
  const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  if (!secret) throw new Error("VERCEL_AUTOMATION_BYPASS_SECRET is required");

  const { headers } = await fetch(baseURL, {
    headers: {
      "x-vercel-protection-bypass": secret,
      "x-vercel-set-bypass-cookie": "true",
    },
    redirect: "manual",
  });
  const { hostname } = new URL(headers.get("location") ?? "", baseURL);
  if (hostname !== new URL(baseURL).hostname)
    throw new Error(`Deployment protection redirected to ${hostname}`);

  await context.addCookies(
    headers.getSetCookie().map((cookie) => {
      const [pair] = cookie.split(";");
      const separator = pair.indexOf("=");

      return {
        name: pair.slice(0, separator),
        url: baseURL,
        value: pair.slice(separator + 1),
      };
    }),
  );
};

const digitsAndLetters = (text: string) => text.replace(/[\s/]/g, "");

// 綠界 SDK 把付款欄位直接寫進 #ECPayPayment。遮罩和檢查掛在按鍵事件上，要逐字輸入；
// 表單剛出現時輸入的字偶爾會掉，所以填完要核對，不對就重填
const typeInto = (field: Locator, text: string) =>
  expect(async () => {
    await field.clear();
    await field.pressSequentially(text, { delay: 100 });
    expect(digitsAndLetters(await field.inputValue())).toBe(
      digitsAndLetters(text),
    );
  }).toPass({ timeout: 30_000 });

export const fillTestCard = async (page: Page) => {
  const expiry = taipeiParts(Date.now() + 62 * 24 * 60 * 60 * 1000);
  const form = page.locator("#ECPayPayment");

  await typeInto(form.locator("#CardNo"), TEST_CARD.number);
  await typeInto(
    form.locator("#CardValid"),
    `${expiry.month}${expiry.year.slice(-2)}`,
  );
  await typeInto(form.locator("#CardCV_V2"), TEST_CARD.cvv);
  await typeInto(form.locator("#CardholderName"), TEST_CARD.holder);
};
