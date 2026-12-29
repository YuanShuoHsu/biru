"use client";

import { useTranslations } from "next-intl";

import CardDialogContent from "@/components/CardDialogContent";

import { useDialogStore } from "@/providers/dialog-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import { findItemById, getLatestItems, getTopSoldItems } from "@/utils/menus";

export const useEditCartItem = () => {
  const { menu } = useMenuStore((state) => state);
  const { setDialog } = useDialogStore((state) => state);

  const tDialog = useTranslations("dialog");

  return (item: CartItem) => {
    const { menuItemId } = item;
    const menuItem = findItemById(menu, menuItemId);
    if (!menuItem) return;

    setDialog({
      cancelText: tDialog("close"),
      confirmText: tDialog("updateCart"),
      content: (
        <CardDialogContent
          cartItem={item}
          isLatest={getLatestItems(menu).some(({ id }) => id === menuItemId)}
          isTopSold={getTopSoldItems(menu).some(({ id }) => id === menuItemId)}
          menu={menu}
          menuItem={menuItem}
        />
      ),
      formId: "add-to-cart-form",
      open: true,
      scroll: "paper",
      title: menuItem.name,
    });
  };
};
