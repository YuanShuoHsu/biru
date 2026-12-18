import { useTranslations } from "next-intl";
import * as z from "zod";

export const useRenamePasskeyFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    name: z
      .string()
      .trim()
      .min(1, { error: tValidation("passkeyName.required") }),
  });
};

export type RenamePasskeyForm = z.infer<
  ReturnType<typeof useRenamePasskeyFormSchema>
>;
