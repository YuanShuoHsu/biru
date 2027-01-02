const EMPTY_HEIGHT = 123;
const SUMMARY_HEIGHT = 65;
const ITEM_HEIGHT = { xs: 183, sm: 244 };

export const getCartSkeletonHeight = (itemCount: number, extraHeight = 0) =>
  itemCount
    ? {
        xs: SUMMARY_HEIGHT + ITEM_HEIGHT.xs * itemCount + extraHeight,
        sm: SUMMARY_HEIGHT + ITEM_HEIGHT.sm * itemCount + extraHeight,
      }
    : EMPTY_HEIGHT + extraHeight;
