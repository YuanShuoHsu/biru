export const BOTTOM_NAVIGATION_HEIGHT = "--bottom-navigation-height";
export const BOTTOM_NAVIGATION_ACTIONS_HEIGHT = 56;

// https://nextjs.org/docs/app/guides/preserving-ui-state
// 離開的頁面會以 display: none 留在 DOM，只看屬性會把它的底部列也算進去
const ON_CURRENT_PAGE =
  ':not([style*="display: none"], [style*="display: none"] *)';
export const BOTTOM_BAR_SELECTOR = `[data-bottom-bar]${ON_CURRENT_PAGE}`;
export const CHECKOUT_SELECTOR = `[data-checkout]${ON_CURRENT_PAGE}`;
