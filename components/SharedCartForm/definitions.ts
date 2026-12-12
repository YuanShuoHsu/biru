import { useTranslations } from "next-intl";
import * as z from "zod";

import type { SharedCartAvatar } from "@/types/sharedCarts";

const NICKNAME_MAX_LENGTH = 20;

// https://github.com/validatorjs/validator.js/blob/13.15.35/src/lib/isLength.js
const nicknameLength = (nickname: string) =>
  nickname.length -
  (nickname.match(/[^\uFE0F\uFE0E][\uFE0F\uFE0E]/g)?.length ?? 0) -
  (nickname.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g)?.length ?? 0);

export const useSharedCartFormSchema = (join: boolean) => {
  const tValidation = useTranslations("validation");

  return z.object({
    avatar: z.custom<SharedCartAvatar | "">(),
    nickname: z
      .string()
      .trim()
      .refine((nickname) => nicknameLength(nickname) <= NICKNAME_MAX_LENGTH, {
        error: tValidation("nickname.maxLength", {
          max: NICKNAME_MAX_LENGTH,
        }),
      })
      .regex(
        /^[^\p{Cc}\p{Co}\p{Cn}\p{Cs}\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069]*$/u,
        {
          error: tValidation("nickname.printable"),
        },
      ),
    code: join
      ? z.string().regex(/^\d{4}$/, { error: tValidation("sharedCartCode") })
      : z.string(),
  });
};

export type SharedCartFormAction = "create" | "join" | "profile";

export type SharedCartForm = z.infer<
  ReturnType<typeof useSharedCartFormSchema>
>;
