import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  PRINTABLE_NICKNAME_PATTERN,
  nicknameLength,
} from "@/components/SharedCartForm/definitions";

import { leaderboardDisplayValues } from "@/types/api";

export const LEADERBOARD_NICKNAME_MAX_LENGTH = 12;

export const useLeaderboardProfileFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      display: z.enum(leaderboardDisplayValues),
      nickname: z
        .string()
        .trim()
        .refine(
          (nickname) =>
            nicknameLength(nickname) <= LEADERBOARD_NICKNAME_MAX_LENGTH,
          {
            error: tValidation("nickname.maxLength", {
              max: LEADERBOARD_NICKNAME_MAX_LENGTH,
            }),
          },
        )
        .regex(PRINTABLE_NICKNAME_PATTERN, {
          error: tValidation("nickname.printable"),
        }),
      memberAvatar: z.boolean(),
    })
    .superRefine(({ display, nickname }, ctx) => {
      if (display === "nickname" && !nickname)
        ctx.addIssue({
          code: "custom",
          message: tValidation("nickname.required"),
          path: ["nickname"],
        });
    });
};

export type LeaderboardProfileForm = z.infer<
  ReturnType<typeof useLeaderboardProfileFormSchema>
>;
