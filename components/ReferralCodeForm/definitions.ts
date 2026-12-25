import { useTranslations } from "next-intl";
import * as z from "zod";

import { REFERRAL_CODE_MAX_LENGTH } from "@/utils/referrals";

export const useReferralCodeFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    code: z
      .string()
      .trim()
      .min(1, { error: tValidation("referralCode.required") })
      .max(REFERRAL_CODE_MAX_LENGTH, {
        error: tValidation("referralCode.invalid"),
      }),
  });
};

export type ReferralCodeForm = z.infer<
  ReturnType<typeof useReferralCodeFormSchema>
>;
