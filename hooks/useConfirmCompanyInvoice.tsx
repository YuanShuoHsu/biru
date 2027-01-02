import { useTranslations } from "next-intl";
import { useSWRConfig } from "swr";

import { Stack, TextField } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { CustomerInvoiceFormValues } from "@/utils/customerInvoice";

const FieldsStack = styled(Stack)(({ theme }) => ({
  paddingTop: theme.spacing(2),
  gap: theme.spacing(2),
}));

export const useConfirmCompanyInvoice = () => {
  const { setDialog } = useDialogStore((state) => state);

  // https://swr.vercel.app/docs/advanced/cache#access-current-cache-provider
  const { cache } = useSWRConfig();

  const tOrder = useTranslations("order");

  return async ({
    customerAddr,
    customerIdentifier,
    customerName,
    type,
  }: CustomerInvoiceFormValues["invoice"]) => {
    if (
      type !== "company" ||
      cache.get(`/api/gcis/${customerIdentifier}`)?.data
    )
      return true;

    return new Promise<boolean>((resolve) => {
      setDialog({
        cancelText: tOrder("checkout.invoice.confirmCompany.back"),
        confirmText: tOrder("checkout.invoice.confirmCompany.confirm"),
        content: (
          <FieldsStack>
            {[
              {
                label: tOrder("checkout.invoice.customerIdentifier.label"),
                value: customerIdentifier,
              },
              {
                label: tOrder("checkout.invoice.customerName"),
                value: customerName,
              },
              {
                label: tOrder("checkout.invoice.customerAddr"),
                value: customerAddr,
              },
            ].map(({ label, value }) => (
              <TextField
                fullWidth
                key={label}
                label={label}
                multiline
                slotProps={{ input: { readOnly: true } }}
                value={value}
              />
            ))}
          </FieldsStack>
        ),
        contentText: tOrder("checkout.invoice.confirmCompany.description"),
        onCancel: async () => resolve(false),
        onConfirm: async () => resolve(true),
        open: true,
        title: tOrder("checkout.invoice.confirmCompany.title"),
      });
    });
  };
};
