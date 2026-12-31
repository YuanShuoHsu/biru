import * as z from "zod";

import { useCustomerInvoiceSchema } from "@/utils/customerInvoice";

export const usePrepaidPurchaseFormSchema = () => {
  const { customer, invoice, refine } = useCustomerInvoiceSchema({
    invoiceRequired: true,
    telephoneRequired: false,
  });

  return z.object({ customer, invoice }).superRefine(refine);
};
