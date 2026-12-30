import {
  type CountryCode,
  isValidPhoneNumber,
  parsePhoneNumberWithError,
} from "libphonenumber-js";
import { useTranslations } from "next-intl";
import * as z from "zod";

import type { Locale } from "@/i18n/routing";

import {
  createOrderInvoiceDtoCarrierTypeValues,
  createOrderInvoiceDtoTypeValues,
} from "@/types/api";
import type { Session } from "@/types/auth";
import type { CheckoutDefaults } from "@/types/checkoutDefaults";
import type { CreateOrderDto } from "@/types/orders";

import { formatFullName } from "@/utils/auth";
import {
  BUSINESS_NUMBER_PATTERN,
  isValidBusinessNumber,
} from "@/utils/businessNumber";
import { getPhoneDefaults } from "@/utils/countries";

export const CUSTOMER_NAME_MAX_LENGTH = 60;
export const CUSTOMER_ADDR_MAX_LENGTH = 100;

export type InvoiceType = (typeof createOrderInvoiceDtoTypeValues)[number];
export type CarrierType =
  | (typeof createOrderInvoiceDtoCarrierTypeValues)[number]
  | "none";

export const useCustomerInvoiceSchema = ({
  invoiceRequired,
  telephoneRequired,
}: {
  invoiceRequired: boolean;
  telephoneRequired: boolean;
}) => {
  const tValidation = useTranslations("validation");

  const customer = z.object({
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
    telephone: telephoneRequired
      ? z
          .string()
          .trim()
          .min(1, { error: tValidation("telephone.required") })
      : z.string().trim(),
  });

  const invoice = z.object({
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
        (val) => !invoiceRequired || !val || /^\d{3,7}$/.test(val),
        tValidation("donateCode.invalid"),
      ),
    type: z.enum(createOrderInvoiceDtoTypeValues).nullable(),
  });

  const refine = (
    data: {
      customer: z.infer<typeof customer>;
      invoice: z.infer<typeof invoice>;
    },
    ctx: z.RefinementCtx,
  ) => {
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

    if (invoiceRequired && !data.invoice.type) {
      ctx.addIssue({
        code: "custom",
        message: tValidation("invoiceType.notSelected"),
        path: ["invoice", "type"],
      });
    } else if (!data.customer.email && !data.customer.telephone) {
      for (const field of ["email", "telephone"] as const) {
        ctx.addIssue({
          code: "custom",
          message: tValidation(
            invoiceRequired ? "contact.requiredForInvoice" : "contact.required",
          ),
          path: ["customer", field],
        });
      }
    }

    if (!invoiceRequired) return;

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
  };

  return { customer, invoice, refine };
};

export type CustomerInvoiceFormValues = {
  [K in "customer" | "invoice"]: z.infer<
    ReturnType<typeof useCustomerInvoiceSchema>[K]
  >;
};

export const getCustomerInvoiceDefaults = (
  user: Session["user"] | undefined,
  locale: Locale,
  lastInvoice?: CheckoutDefaults["invoice"],
): CustomerInvoiceFormValues => {
  const { countryCode, telephone } = getPhoneDefaults(
    user?.phoneNumber,
    locale,
  );

  return {
    customer: {
      countryCode: countryCode ?? "",
      email: user?.email || "",
      name: user
        ? formatFullName(user.lang, user.firstName, user.lastName)
        : "",
      telephone: telephone ?? "",
    },
    invoice: {
      carrierType: "none",
      carrierNum: "",
      customerAddr: "",
      customerIdentifier: "",
      customerName: "",
      donateCode: "",
      type: "personal",
      ...lastInvoice,
    },
  };
};

export const toOrderCustomer = ({
  countryCode,
  email,
  name,
  telephone,
}: CustomerInvoiceFormValues["customer"]): CreateOrderDto["customer"] => ({
  email: email || undefined,
  name,
  telephone: telephone
    ? parsePhoneNumberWithError(telephone, countryCode as CountryCode).number
    : undefined,
});

export const toOrderInvoice = (
  invoice: CustomerInvoiceFormValues["invoice"],
  type: InvoiceType,
): CreateOrderDto["invoice"] => {
  const carrier = type === "personal" ? invoice.carrierType : "";
  const company = type === "company" ? invoice : null;

  return {
    carrierType: carrier && carrier !== "none" ? carrier : undefined,
    carrierNum:
      carrier === "mobile" || carrier === "certificate"
        ? invoice.carrierNum
        : undefined,
    customerAddr: company?.customerAddr || undefined,
    customerIdentifier: company?.customerIdentifier || undefined,
    customerName: company?.customerName || undefined,
    donateCode: type === "donate" ? invoice.donateCode : undefined,
    type,
  };
};
