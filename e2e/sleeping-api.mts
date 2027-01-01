// 給 next start 先載入：頁面已經兩天沒人看，後端休眠中，請求送出後一直沒有回應
const TWO_DAYS = 2 * 24 * 60 * 60 * 1_000;

const { fetch } = globalThis;

Object.defineProperty(performance, "timeOrigin", {
  value: performance.timeOrigin + TWO_DAYS,
});

globalThis.fetch = (input, init) =>
  String(input instanceof Request ? input.url : input).startsWith(
    process.env.NEXT_PUBLIC_NEST_URL!,
  )
    ? new Promise(() => {})
    : fetch(input, init);
