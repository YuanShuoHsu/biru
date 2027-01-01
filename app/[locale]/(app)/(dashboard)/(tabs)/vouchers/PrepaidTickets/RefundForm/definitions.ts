import { useTranslations } from "next-intl";
import * as z from "zod";

export const useRefundFormSchema = (hasSeveralSets: boolean) => {
  const tValidation = useTranslations("validation");

  return z.object({
    setNumbers: z
      .array(z.string())
      .refine((setNumbers) => !hasSeveralSets || setNumbers.length > 0, {
        error: tValidation("prepaidSets.notSelected"),
      }),
  });
};

export type RefundFormValues = z.infer<ReturnType<typeof useRefundFormSchema>>;
