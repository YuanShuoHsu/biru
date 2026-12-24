import { type CountryCode, isValidPhoneNumber } from "libphonenumber-js";
import { useTranslations } from "next-intl";
import * as z from "zod";

import { RESERVATION_NOTE_MAX_LENGTH } from "@/constants/reservations";

export const useReservationFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      countryCode: z
        .string()
        .min(1, { error: tValidation("countryCode.notSelected") }),
      date: z
        .string()
        .min(1, { error: tValidation("reservationDate.required") }),
      name: z
        .string()
        .trim()
        .min(1, { error: tValidation("name.required") })
        .max(50, { error: tValidation("name.maxLength") }),
      note: z
        .string()
        .trim()
        .max(RESERVATION_NOTE_MAX_LENGTH, {
          error: tValidation("reservationNote.maxLength", {
            max: RESERVATION_NOTE_MAX_LENGTH,
          }),
        }),
      partySize: z
        .string()
        .min(1, { error: tValidation("partySize.notSelected") }),
      startAt: z
        .string()
        .min(1, { error: tValidation("reservationSlot.required") }),
      telephone: z
        .string()
        .trim()
        .min(1, { error: tValidation("telephone.required") }),
    })
    .superRefine((data, ctx) => {
      if (
        data.telephone &&
        !isValidPhoneNumber(data.telephone, data.countryCode as CountryCode)
      )
        ctx.addIssue({
          code: "custom",
          message: tValidation("telephone.invalid"),
          path: ["telephone"],
        });
    });
};

export type ReservationFormValues = z.infer<
  ReturnType<typeof useReservationFormSchema>
>;

export type ReservationChoice = Pick<
  ReservationFormValues,
  "date" | "partySize" | "startAt"
>;
