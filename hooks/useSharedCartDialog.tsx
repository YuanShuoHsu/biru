"use client";

import { useTranslations } from "next-intl";

import SharedCartForm, { sharedCartFormId } from "@/components/SharedCartForm";

import { useDialogStore } from "@/providers/dialog-store-provider";

export const useSharedCartDialog = () => {
  const { setDialog } = useDialogStore((state) => state);

  const tOrder = useTranslations("order");

  return (join: boolean) => {
    const action = join ? "join" : "create";

    setDialog({
      confirmText: tOrder(`sharedCart.${action}.confirm`),
      content: <SharedCartForm join={join} />,
      formId: sharedCartFormId(join),
      open: true,
      title: tOrder(`sharedCart.${action}.title`),
    });
  };
};
