import { TABLET_PATH } from "@/constants/tablet";

import { routing } from "@/i18n/routing";

const ORDER_ID_KEY = "biru-tablet-order-id";

export const rememberTabletOrder = (orderId: string) =>
  sessionStorage.setItem(ORDER_ID_KEY, orderId);

export const isTabletOrder = (orderId: string | null) =>
  !!orderId && sessionStorage.getItem(ORDER_ID_KEY) === orderId;

// 整頁重新載入才會清掉記憶體裡的表單、SWR 快取與 cacheComponents 保留的頁面狀態
export const restartTablet = () => {
  localStorage.clear();
  sessionStorage.clear();
  window.location.replace(`/${routing.defaultLocale}${TABLET_PATH}`);
};
