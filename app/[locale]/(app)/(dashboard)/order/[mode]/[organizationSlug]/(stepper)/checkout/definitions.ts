import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { type CountryCode, isValidPhoneNumber } from "libphonenumber-js";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import * as z from "zod";

import { ORDER_MODE } from "@/constants/orderMode";
import { PICKUP_MINUTES_STEP } from "@/constants/pickup";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { usePickupLeadMinutes } from "@/hooks/usePickupLeadMinutes";

import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import {
  createOrderDtoPaymentValues,
  createOrderInvoiceDtoCarrierTypeValues,
  createOrderInvoiceDtoTypeValues,
} from "@/types/api";
import type { OrganizationResponse } from "@/types/organizations";

import {
  BUSINESS_NUMBER_PATTERN,
  isValidBusinessNumber,
} from "@/utils/businessNumber";
import { getCartAvailableHours } from "@/utils/menus";
import { getMinutesUntilClose, isOpenAt } from "@/utils/openingHours";
import { getPickupLeadMinutes, getPickupWindow } from "@/utils/pickup";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

// 綠界 B2B 發票的買受人名稱與地址上限，與 biru-api CreateOrderInvoiceDto 一致
export const CUSTOMER_NAME_MAX_LENGTH = 60;
export const CUSTOMER_ADDR_MAX_LENGTH = 100;

export type InvoiceType = (typeof createOrderInvoiceDtoTypeValues)[number];
export type CarrierType =
  | (typeof createOrderInvoiceDtoCarrierTypeValues)[number]
  | "none";

export const useCustomerPaymentFormSchema = (
  organization: OrganizationResponse,
  items: CartItem[],
) => {
  const { mode } = useParams();
  const isPickup = mode === ORDER_MODE.Pickup;

  const { menu } = useMenuStore((state) => state);
  const { pickupLeadMinutes } = usePickupLeadMinutes(organization, items);

  const tValidation = useTranslations("validation");

  return z
    .object({
      coupon: z.string(),
      customer: z.object({
        countryCode: z
          .string()
          .min(1, { error: tValidation("countryCode.notSelected") }),
        email: z.union([
          z.literal(""),
          z.email({ error: tValidation("email.invalid") }),
        ]),
        name: z
          .string()
          .trim()
          .min(1, { error: tValidation("name.required") }),
        remark: z
          .string()
          .trim()
          .max(160, { error: tValidation("remark.maxLength") }),
        telephone: isPickup
          ? z
              .string()
              .trim()
              .min(1, { error: tValidation("telephone.required") })
          : z.string().trim(),
      }),
      invoice: z.object({
        carrierType: z.union([
          z.enum(createOrderInvoiceDtoCarrierTypeValues),
          z.literal("none"),
          z.literal(""),
        ]),
        carrierNum: z.string().trim(),
        customerAddr: z.string().trim(),
        customerIdentifier: z.string().trim(),
        customerName: z.string().trim(),
        donateCode: z
          .string()
          .trim()
          .refine(
            (val) => !val || /^\d{3,7}$/.test(val),
            tValidation("donateCode.invalid"),
          ),
        type: z.enum(createOrderInvoiceDtoTypeValues).nullable(),
      }),
      payment: z.enum(createOrderDtoPaymentValues).nullable(),
      pickupTime: z.string(),
    })
    .superRefine((data, ctx) => {
      if (
        data.customer.telephone &&
        !isValidPhoneNumber(
          data.customer.telephone,
          data.customer.countryCode as CountryCode,
        )
      ) {
        ctx.addIssue({
          code: "custom",
          message: tValidation("telephone.invalid"),
          path: ["customer", "telephone"],
        });
      }

      if (!data.invoice.type) {
        ctx.addIssue({
          code: "custom",
          message: tValidation("invoiceType.notSelected"),
          path: ["invoice", "type"],
        });
      } else if (!data.customer.email && !data.customer.telephone) {
        for (const field of ["email", "telephone"] as const) {
          ctx.addIssue({
            code: "custom",
            message: tValidation("contact.requiredForInvoice"),
            path: ["customer", field],
          });
        }
      }

      if (!data.payment) {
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

      switch (data.invoice.type) {
        case "personal":
          if (!data.invoice.carrierType) {
            ctx.addIssue({
              code: "custom",
              message: tValidation("carrierType.notSelected"),
              path: ["invoice", "carrierType"],
            });
          } else if (data.invoice.carrierType === "mobile") {
            if (!/^\/[A-Z0-9+\-.]{7}$/.test(data.invoice.carrierNum)) {
              ctx.addIssue({
                code: "custom",
                message: tValidation("carrierNum.mobile.invalid"),
                path: ["invoice", "carrierNum"],
              });
            }
          } else if (data.invoice.carrierType === "certificate") {
            if (!/^[A-Z]{2}\d{14}$/.test(data.invoice.carrierNum)) {
              ctx.addIssue({
                code: "custom",
                message: tValidation("carrierNum.certificate.invalid"),
                path: ["invoice", "carrierNum"],
              });
            }
          }
          break;
        case "company":
          if (!data.invoice.customerAddr) {
            ctx.addIssue({
              code: "custom",
              message: tValidation("customerAddr.required"),
              path: ["invoice", "customerAddr"],
            });
          } else if (
            data.invoice.customerAddr.length > CUSTOMER_ADDR_MAX_LENGTH
          ) {
            ctx.addIssue({
              code: "custom",
              message: tValidation("customerAddr.maxLength", {
                max: CUSTOMER_ADDR_MAX_LENGTH,
              }),
              path: ["invoice", "customerAddr"],
            });
          }
          if (!data.invoice.customerIdentifier) {
            ctx.addIssue({
              code: "custom",
              message: tValidation("customerIdentifier.required"),
              path: ["invoice", "customerIdentifier"],
            });
          } else if (
            !BUSINESS_NUMBER_PATTERN.test(data.invoice.customerIdentifier)
          ) {
            ctx.addIssue({
              code: "custom",
              message: tValidation("businessNumber.invalid"),
              path: ["invoice", "customerIdentifier"],
            });
          } else if (!isValidBusinessNumber(data.invoice.customerIdentifier)) {
            ctx.addIssue({
              code: "custom",
              message: tValidation("businessNumber.checksum"),
              path: ["invoice", "customerIdentifier"],
            });
          }
          if (!data.invoice.customerName) {
            ctx.addIssue({
              code: "custom",
              message: tValidation("customerName.required"),
              path: ["invoice", "customerName"],
            });
          } else if (
            data.invoice.customerName.length > CUSTOMER_NAME_MAX_LENGTH
          ) {
            ctx.addIssue({
              code: "custom",
              message: tValidation("customerName.maxLength", {
                max: CUSTOMER_NAME_MAX_LENGTH,
              }),
              path: ["invoice", "customerName"],
            });
          }
          break;
        case "donate":
          if (!data.invoice.donateCode) {
            ctx.addIssue({
              code: "custom",
              message: tValidation("donateCode.required"),
              path: ["invoice", "donateCode"],
            });
          }
          break;
      }
    });
};

export type CustomerPaymentFormValues = z.infer<
  ReturnType<typeof useCustomerPaymentFormSchema>
>;
