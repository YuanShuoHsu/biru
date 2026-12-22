import dayjs from "dayjs";
import { type CountryCode, isValidPhoneNumber } from "libphonenumber-js";
import { useTranslations } from "next-intl";
import * as z from "zod";

const MIN_BIRTH_DATE = "1900-01-01";

export const useProfileFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      lastName: z.string().trim().optional(),
      firstName: z
        .string()
        .trim()
        .min(1, { error: tValidation("firstName.required") }),
      bio: z
        .string()
        .trim()
        .max(160, { error: tValidation("bio.maxLength") })
        .optional(),
      birthDate: z.string().superRefine((value, ctx) => {
        if (!value) return;

        const addIssue = (error: "invalid" | "maxDate" | "minDate") =>
          ctx.addIssue({
            code: "custom",
            message: tValidation(`birthDate.${error}`),
          });

        if (!dayjs(value).isValid()) return addIssue("invalid");
        if (value < MIN_BIRTH_DATE) return addIssue("minDate");
        if (value > dayjs().format("YYYY-MM-DD")) addIssue("maxDate");
      }),
      countryCode: z
        .string()
        .min(1, { error: tValidation("countryCode.notSelected") }),
      telephone: z.string().trim(),
      emailSubscribed: z.boolean(),
    })
    .superRefine((data, ctx) => {
      if (
        data.telephone &&
        !isValidPhoneNumber(data.telephone, data.countryCode as CountryCode)
      ) {
        ctx.addIssue({
          code: "custom",
          message: tValidation("telephone.invalid"),
          path: ["telephone"],
        });
      }
    });
};

export type ProfileForm = z.infer<ReturnType<typeof useProfileFormSchema>>;
