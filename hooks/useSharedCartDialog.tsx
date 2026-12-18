"use client";

import { useTranslations } from "next-intl";

import SharedCartForm, { sharedCartFormId } from "@/components/SharedCartForm";
import type {
  SharedCartForm as SharedCartFormValues,
  SharedCartFormAction,
} from "@/components/SharedCartForm/definitions";

import { useDialogStore } from "@/providers/dialog-store-provider";

export const useSharedCartDialog = () => {
  const { setDialog } = useDialogStore((state) => state);

  const tOrder = useTranslations("order");

  return (
    action: SharedCartFormAction,
    defaultValues?: Partial<SharedCartFormValues>,
  ) => {
    setDialog({
      confirmText: tOrder(`sharedCart.${action}.confirm`),
      content: <SharedCartForm action={action} defaultValues={defaultValues} />,
      formId: sharedCartFormId(action),
      open: true,
      title: tOrder(`sharedCart.${action}.title`),
    });
  };
};
