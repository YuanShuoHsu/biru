import { useTranslations } from "next-intl";
import * as z from "zod";

export const usePasswordFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    password: z
      .string()
      .trim()
      .min(1, { error: tValidation("currentPassword.required") }),
  });
};

export type PasswordForm = z.infer<ReturnType<typeof usePasswordFormSchema>>;

export const useVerifyTotpFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    code: z
      .string()
      .overwrite((code) => code.replace(/\s/g, ""))
      .regex(/^\d{6}$/, { error: tValidation("twoFactorCode.invalid") }),
  });
};

export type VerifyTotpForm = z.infer<
  ReturnType<typeof useVerifyTotpFormSchema>
>;
