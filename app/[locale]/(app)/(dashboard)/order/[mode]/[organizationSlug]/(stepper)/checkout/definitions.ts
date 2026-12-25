import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import * as z from "zod";

import { ORDER_MODE } from "@/constants/orderMode";
import { PICKUP_MINUTES_STEP } from "@/constants/pickup";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { usePickupLeadMinutes } from "@/hooks/usePickupLeadMinutes";

import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import { createOrderDtoPaymentValues } from "@/types/api";
import type { OrganizationResponse } from "@/types/organizations";

import { useCustomerInvoiceSchema } from "@/utils/customerInvoice";
import { getCartAvailableHours } from "@/utils/menus";
import { getMinutesUntilClose, isOpenAt } from "@/utils/openingHours";
import { getPickupLeadMinutes, getPickupWindow } from "@/utils/pickup";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const useCustomerPaymentFormSchema = (
  organization: OrganizationResponse,
  items: CartItem[],
  isFree: boolean,
) => {
  const { mode } = useParams();
  const isPickup = mode === ORDER_MODE.Pickup;

  const { menu } = useMenuStore((state) => state);
  const { pickupLeadMinutes } = usePickupLeadMinutes(organization, items);

  const customerInvoice = useCustomerInvoiceSchema({
    invoiceRequired: !isFree,
    telephoneRequired: isPickup,
  });

  const tValidation = useTranslations("validation");

  return z
    .object({
      coupon: z.string(),
      customer: customerInvoice.customer.extend({
        remark: z
          .string()
          .trim()
          .max(160, { error: tValidation("remark.maxLength") }),
      }),
      invoice: customerInvoice.invoice,
      payment: z.enum(createOrderDtoPaymentValues).nullable(),
      pickupTime: z.string(),
    })
    .superRefine((data, ctx) => {
      customerInvoice.refine(data, ctx);

      if (!isFree && !data.payment) {
        ctx.addIssue({
          code: "custom",
          message: tValidation("payment.notSelected"),
          path: ["payment"],
        });
      }

      if (isPickup) {
        const pickupTime = dayjs(data.pickupTime).tz(STORE_TIMEZONE);
        const leadMinutes = getPickupLeadMinutes(
          organization,
          pickupLeadMinutes,
        );
        const advanceDays = organization.pickupMaxAdvanceDays;
        const { cutoffMinutes, from, openingHours, specialHours, to } =
          getPickupWindow(
            organization,
            dayjs().tz(STORE_TIMEZONE),
            pickupLeadMinutes,
          );

        const addPickupTimeIssue = (message: string) =>
          ctx.addIssue({ code: "custom", message, path: ["pickupTime"] });

        if (!data.pickupTime) {
          addPickupTimeIssue(tValidation("pickupTime.notSelected"));
        } else if (!pickupTime.isValid()) {
          addPickupTimeIssue(tValidation("pickupTime.invalid"));
        } else if (pickupTime.isBefore(from)) {
          addPickupTimeIssue(
            tValidation("pickupTime.minDateTime", { minutes: leadMinutes }),
          );
        } else if (pickupTime.isAfter(to)) {
          addPickupTimeIssue(
            tValidation("pickupTime.maxDateTime", { days: advanceDays }),
          );
        } else if (pickupTime.minute() % PICKUP_MINUTES_STEP !== 0) {
          addPickupTimeIssue(
            tValidation("pickupTime.minutesStep", {
              minutes: PICKUP_MINUTES_STEP,
            }),
          );
        } else if (!isOpenAt(openingHours, pickupTime, specialHours)) {
          addPickupTimeIssue(tValidation("pickupTime.closed"));
        } else {
          const unavailableItem = getCartAvailableHours(menu, items).find(
            ({ availableHours }) => !isOpenAt(availableHours, pickupTime),
          );

          if (
            getMinutesUntilClose(
              openingHours,
              pickupTime,
              specialHours,
              cutoffMinutes,
            ) < cutoffMinutes
          )
            addPickupTimeIssue(
              tValidation("pickupTime.beforeClosing", {
                minutes: cutoffMinutes,
              }),
            );
          else if (unavailableItem)
            addPickupTimeIssue(
              tValidation("pickupTime.itemUnavailable", {
                name: unavailableItem.name,
              }),
            );
        }
      }
    });
};

export type CustomerPaymentFormValues = z.infer<
  ReturnType<typeof useCustomerPaymentFormSchema>
>;
