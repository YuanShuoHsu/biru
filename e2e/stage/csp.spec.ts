import { createCipheriv, createDecipheriv } from "node:crypto";

import { type BrowserContext, type Page, expect, test } from "@playwright/test";

import auth from "../../messages/zh-TW/auth.json";

const ADMIN_URL = "https://stage-admin.birucoffee.com";
const ADMIN_POLICY =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net/npm/browser-image-compression@2.0.2/dist/browser-image-compression.js; style-src 'self' 'unsafe-inline' https://*.ecpay.com.tw; img-src 'self' blob: data: https://tuhomaguumajsxqdksdd.supabase.co https://*.googleusercontent.com https://*.ecpay.com.tw; font-src 'self' https://*.ecpay.com.tw; media-src 'self' blob: https://tuhomaguumajsxqdksdd.supabase.co; connect-src 'self' blob: data: https://stage-api.birucoffee.com wss://stage-api.birucoffee.com https://tuhomaguumajsxqdksdd.supabase.co https://tuhomaguumajsxqdksdd.storage.supabase.co https://o4512615333625856.ingest.us.sentry.io; frame-src https://www.google.com; worker-src 'self' blob:; form-action 'self'; base-uri 'self' https://*.ecpay.com.tw; frame-ancestors 'none'; object-src 'none'";

test.use({ video: "off" });
test.setTimeout(90_000);

// https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation
// 不用 extraHTTPHeaders：它會把密鑰一起送到綠界與 API
const passDeploymentProtection = async (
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

const watch = async (page: Page) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (
      /Content Security Policy|Refused to/i.test(message.text()) &&
      !message.text().includes("vercel.live")
    )
      violations.push(message.text().slice(0, 300));
  });
  await page.exposeFunction("reportViolation", (v: string) => {
    if (!v.includes("vercel.live")) violations.push(v);
  });
  await page.addInitScript(() =>
    document.addEventListener("securitypolicyviolation", (e) =>
      (
        window as unknown as { reportViolation: (v: string) => void }
      ).reportViolation(`${e.effectiveDirective} ${e.blockedURI}`),
    ),
  );

  return violations;
};

const dump = async (name: string, page: Page) => {
  const image = await page.screenshot({
    quality: 45,
    scale: "css",
    type: "jpeg",
  });
  const data = image.toString("base64");
  for (let i = 0; i < data.length; i += 4000)
    console.log(`IMG ${name} ${data.slice(i, i + 4000)}`);
};

const openAdmin = async (page: Page) => {
  const response = await page.goto(`${ADMIN_URL}/zh-TW/auth/sign-in`);
  const real = response?.ok() && new URL(page.url()).origin === ADMIN_URL;
  console.log(
    "ADMIN",
    response?.status(),
    new URL(page.url()).hostname,
    "real:",
    real,
  );
  if (!real) {
    await page.route(`${ADMIN_URL}/csp-check`, (route) =>
      route.fulfill({
        body: "<!doctype html><html><head></head><body></body></html>",
        headers: {
          "content-security-policy": ADMIN_POLICY,
          "content-type": "text/html",
        },
      }),
    );
    await page.goto(`${ADMIN_URL}/csp-check`);
  }

  return real;
};

test.skip("front: map", async ({ baseURL, context, page }) => {
  await passDeploymentProtection(context, baseURL!);
  const violations = await watch(page);
  const response = await page.goto("/zh-TW/company/about");
  console.log(
    "ENFORCED",
    /default-src/.test(response?.headers()["content-security-policy"] ?? ""),
  );
  const map = page.locator('iframe[src*="google.com"]').first();
  await map.scrollIntoViewIfNeeded();
  await page.waitForTimeout(6000);
  const body = map.contentFrame().locator("body");
  console.log(
    "MAP TEXT",
    (await body.innerText()).slice(0, 200).replace(/\n/g, " "),
  );
  await dump("map", page);
  console.log("VIOLATIONS map", JSON.stringify(violations));
  expect(violations).toEqual([]);
});

test.skip("front: google sign-in and apple pay script", async ({
  baseURL,
  context,
  page,
}) => {
  await passDeploymentProtection(context, baseURL!);
  const violations = await watch(page);
  await page.goto("/zh-TW/auth/sign-in");
  const apple = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const script = document.createElement("script");
        script.src =
          "https://applepay.cdn-apple.com/jsapi/1.latest/apple-pay-sdk.js";
        script.onload = () => resolve("loaded");
        script.onerror = () => resolve("error");
        document.head.append(script);
      }),
  );
  console.log("APPLE PAY SCRIPT", apple);
  await page.getByRole("button", { name: auth.google.signIn }).click();
  await page.waitForURL(/accounts\.google\.com/, { timeout: 30_000 });
  console.log(
    "GOOGLE front",
    new URL(page.url()).hostname,
    new URL(page.url()).pathname,
  );
  await dump("google", page);
  console.log("VIOLATIONS google", JSON.stringify(violations));
  expect(violations).toEqual([]);
});

test.skip("front: apple pay font allowed", async ({
  baseURL,
  context,
  page,
}) => {
  await passDeploymentProtection(context, baseURL!);
  const response = await page.request.get("/zh-TW/auth/sign-in");
  const policy = response
    .headers()
    [
      "content-security-policy"
    ].replace("font-src 'self'", "font-src 'self' https://applepay.cdn-apple.com");
  const violations = await watch(page);
  await page.route("**/csp-check", (route) =>
    route.fulfill({
      body: '<!doctype html><script src="https://applepay.cdn-apple.com/jsapi/1.latest/apple-pay-sdk.js"></script><apple-pay-button buttonstyle="black" type="buy" locale="zh-TW"></apple-pay-button>',
      headers: {
        "content-security-policy": policy,
        "content-type": "text/html",
      },
    }),
  );
  await page.goto("/csp-check");
  await page.waitForTimeout(3000);
  console.log("VIOLATIONS apple font", JSON.stringify(violations));
  expect(violations).toEqual([]);
});

test.skip("admin: google sign-in", async ({ page }) => {
  const violations = await watch(page);
  const real = await openAdmin(page);
  test.skip(!real, "stage admin is protected");
  await page.getByRole("button", { name: /Google/ }).click();
  await page.waitForURL(/accounts\.google\.com/, { timeout: 30_000 });
  console.log("GOOGLE admin", new URL(page.url()).hostname);
  console.log("VIOLATIONS admin google", JSON.stringify(violations));
  expect(violations).toEqual([]);
});

// 綠界文件公開的電子發票測試特店
const issueInvoiceHtml = async () => {
  const key = "ejCk326UnaZWKisg";
  const iv = "q9jcZX8Ib9LM8wYk";
  const MerchantID = "2000132";
  const call = async (path: string, data: object) => {
    const cipher = createCipheriv("aes-128-cbc", key, iv);
    const Data =
      cipher.update(
        encodeURIComponent(JSON.stringify({ MerchantID, ...data })),
        "utf8",
        "base64",
      ) + cipher.final("base64");
    const response = await fetch(`https://einvoice-stage.ecpay.com.tw${path}`, {
      body: JSON.stringify({
        Data,
        MerchantID,
        RqHeader: { Timestamp: Math.floor(Date.now() / 1000) },
      }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });
    const decipher = createDecipheriv("aes-128-cbc", key, iv);
    const text =
      decipher.update((await response.json()).Data, "base64", "utf8") +
      decipher.final("utf8");

    return JSON.parse(decodeURIComponent(text.replace(/\+/g, " ")));
  };
  const issued = await call("/B2CInvoice/Issue", {
    CustomerAddr: "Taipei",
    CustomerEmail: "a@example.com",
    CustomerName: "Test",
    Donation: "0",
    InvType: "07",
    Items: [
      {
        ItemAmount: 100,
        ItemCount: 1,
        ItemName: "測試品項",
        ItemPrice: 100,
        ItemSeq: 1,
        ItemTaxType: "1",
        ItemWord: "份",
      },
    ],
    Print: "1",
    RelateNumber: `CSP${Date.now()}`,
    SalesAmount: 100,
    TaxType: "1",
    vat: "1",
  });
  const printed = await call("/B2CInvoice/InvoicePrint", {
    InvoiceDate: issued.InvoiceDate.slice(0, 10),
    InvoiceNo: issued.InvoiceNo,
    IsShowingDetail: 1,
    PrintStyle: 3,
  });
  console.log(
    "INVOICE",
    issued.RtnCode,
    printed.RtnCode,
    new URL(printed.InvoiceHtml).hostname,
  );
  const html = await (await fetch(printed.InvoiceHtml)).text();
  console.log(
    "RAW",
    JSON.stringify(html.slice(0, 700)),
    "HEAD",
    /<head[^>]*>/i.exec(html)?.[0],
  );

  return html.replace(
    /<head[^>]*>/i,
    (head) => `${head}<base href="${new URL(printed.InvoiceHtml).origin}/" />`,
  );
};

const PRINT_JS =
  '// 跨來源碰不到 contentWindow.print()，改由文件自己列印再通知；\n// 列印對話框按取消也會觸發 afterprint，分不出有沒有真的印出來\nconst PRINT_SCRIPT = `<script>\naddEventListener("afterprint", () => parent.postMessage("afterprint", "*"));\naddEventListener("load", () => print());\n<\/script>`;\n/**\n * 用隱藏 iframe 印出一段 HTML。\n *\n * 綠界的列印頁禁止跨網域嵌入，所以用 srcdoc；條碼與 QR code 由它的程式畫出來，必須允許執行。\n */\nconst printDocument = (html) => new Promise((resolve) => {\n    const frame = document.createElement("iframe");\n    // display: none 的 iframe 不會排版，印出來是空白；只能移到畫面外\n    frame.style.border = "0";\n    frame.style.bottom = "0";\n    frame.style.height = "0";\n    frame.style.position = "fixed";\n    frame.style.right = "0";\n    frame.style.width = "0";\n    // 加 allow-same-origin 等於讓綠界的 HTML 在後台網域執行腳本\n    frame.sandbox.add("allow-modals", "allow-scripts");\n    const handleMessage = ({ data, source }) => {\n        if (source !== frame.contentWindow || data !== "afterprint")\n            return;\n        window.removeEventListener("message", handleMessage);\n        frame.remove();\n        resolve();\n    };\n    window.addEventListener("message", handleMessage);\n    frame.srcdoc = html + PRINT_SCRIPT;\n    document.body.appendChild(frame);\n});\nconst escapeHtml = (value) => value.replace(/[&<>"\']/g, (char) => ({\n    "&": "&amp;",\n    "<": "&lt;",\n    ">": "&gt;",\n    \'"\': "&quot;",\n    "\'": "&#39;",\n})[char]);\nconst printFields = (title, fields) => {\n    const rows = fields\n        .map(([label, value]) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`)\n        .join("");\n    const printWindow = window.open("", "_blank");\n    if (!printWindow)\n        return;\n    printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:sans-serif;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:8px;text-align:left}th{width:30%;background:#f4f4f4}</style></head><body><h1>${escapeHtml(title)}</h1><table>${rows}</table></body></html>`);\n    printWindow.document.close();\n    printWindow.focus();\n    printWindow.print();\n};\n';

test("admin: real printDocument", async ({ page }) => {
  const html = await issueInvoiceHtml();
  const violations = await watch(page);
  const policy = ADMIN_POLICY.replace(
    "script-src 'self'",
    "script-src 'self' https://vendor.ecpay.com.tw/Scripts/ https://vendor-stage.ecpay.com.tw/Scripts/",
  );
  await page.route(`${ADMIN_URL}/csp-check`, (route) =>
    route.fulfill({
      body: `<!doctype html><html><head></head><body><script>${PRINT_JS.replace("</script>", "<\\/script>")};window.printDocument=printDocument</script></body></html>`,
      headers: {
        "content-security-policy": policy,
        "content-type": "text/html",
      },
    }),
  );
  await page.goto(`${ADMIN_URL}/csp-check`);
  const result = await page.evaluate(async (source) => {
    const append = document.body.appendChild.bind(document.body);
    let drawn: unknown;
    document.body.appendChild = ((node: Node) => append(node)) as typeof append;
    const done = (
      window as unknown as { printDocument: (h: string) => Promise<void> }
    ).printDocument(source);
    const sandbox = document.querySelector("iframe")?.getAttribute("sandbox");
    await Promise.race([
      done,
      new Promise((_, r) => setTimeout(() => r(new Error("timeout")), 10000)),
    ]);

    return {
      drawn,
      framesLeft: document.querySelectorAll("iframe").length,
      sandbox,
    };
  }, html);
  console.log(
    "VARIANT real",
    JSON.stringify(result),
    "VIOL",
    JSON.stringify(violations.filter((v) => !v.startsWith("Loading"))),
  );
  expect(result.framesLeft).toBe(0);
});
