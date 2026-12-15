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
      nickname: z.string().trim(),
      memberAvatar: z.boolean(),
    })
    .superRefine(({ display, nickname }, ctx) => {
      if (display !== "nickname") return;

      const message = !nickname
        ? tValidation("nickname.required")
        : nicknameLength(nickname) > LEADERBOARD_NICKNAME_MAX_LENGTH
          ? tValidation("nickname.maxLength", {
              max: LEADERBOARD_NICKNAME_MAX_LENGTH,
            })
          : !PRINTABLE_NICKNAME_PATTERN.test(nickname)
            ? tValidation("nickname.printable")
            : undefined;

      if (message)
        ctx.addIssue({ code: "custom", message, path: ["nickname"] });
    });
};

export type LeaderboardProfileForm = z.infer<
  ReturnType<typeof useLeaderboardProfileFormSchema>
>;
