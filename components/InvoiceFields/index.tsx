"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { useSWRConfig } from "swr";
import useSWRImmutable from "swr/immutable";

import DonateCodeAutocomplete from "@/components/DonateCodeAutocomplete";
import ListRadioGroup from "@/components/ListRadioGroup";
import TextMaskCustom from "@/components/TextMaskCustom";

import { Business, Person, VolunteerActivism } from "@mui/icons-material";
import { CircularProgress, MenuItem, TextField } from "@mui/material";

import type { CheckoutDefaults } from "@/types/checkoutDefaults";
import type { BusinessInfoResponse } from "@/types/gcis";

import {
  BUSINESS_NUMBER_PATTERN,
  isValidBusinessNumber,
} from "@/utils/businessNumber";
import {
  type CarrierType,
  CUSTOMER_ADDR_MAX_LENGTH,
  CUSTOMER_NAME_MAX_LENGTH,
  type CustomerInvoiceFormValues,
  type InvoiceType,
} from "@/utils/customerInvoice";
import { getErrorMessage } from "@/utils/errors";
import type { FetchError } from "@/utils/fetcher";

const INVOICE_TYPES: { icon: React.ElementType; type: InvoiceType }[] = [
  { icon: Person, type: "personal" },
  { icon: Business, type: "company" },
  { icon: VolunteerActivism, type: "donate" },
];

const CARRIER_TYPES: CarrierType[] = ["none", "mobile", "certificate"];

interface InvoiceFieldsProps {
  lastInvoice: CheckoutDefaults["invoice"] | undefined;
}

const InvoiceFields = ({ lastInvoice }: InvoiceFieldsProps) => {
  const {
    clearErrors,
    control,
    formState: { errors, isSubmitted },
    register,
    setValue,
    trigger: triggerValidation,
  } = useFormContext<CustomerInvoiceFormValues>();

  const [
    carrierType,
    customerAddr,
    customerIdentifier,
    customerName,
    donateCode,
    invoiceType,
  ] = useWatch({
    control,
    name: [
      "invoice.carrierType",
      "invoice.customerAddr",
      "invoice.customerIdentifier",
      "invoice.customerName",
      "invoice.donateCode",
      "invoice.type",
    ],
  });

  const shouldFetch =
    invoiceType === "company" && isValidBusinessNumber(customerIdentifier);

  const tOrder = useTranslations("order");

  const fillBusinessInfo = (
    { address, name }: Pick<BusinessInfoResponse, "address" | "name">,
    options: { shouldValidate: boolean },
  ) => {
    setValue("invoice.customerAddr", address, options);
    setValue("invoice.customerName", name, options);
    // setValue 不受 maxLength 限制，超長的登記資料要馬上標出來讓使用者縮短
    const overflowing = [
      ...(address.trim().length > CUSTOMER_ADDR_MAX_LENGTH
        ? (["invoice.customerAddr"] as const)
        : []),
      ...(name.trim().length > CUSTOMER_NAME_MAX_LENGTH
        ? (["invoice.customerName"] as const)
        : []),
    ];
    if (overflowing.length) void triggerValidation(overflowing);
  };

  const [businessInfoIdentifier, setBusinessInfoIdentifier] = useState("");

  // https://swr.vercel.app/docs/advanced/cache#access-current-cache-provider
  const { cache } = useSWRConfig();

  // https://swr.vercel.app/docs/revalidation#disable-automatic-revalidations
  const {
    data: businessInfo,
    error: businessInfoError,
    isLoading: isBusinessInfoLoading,
  } = useSWRImmutable<BusinessInfoResponse, FetchError>(
    shouldFetch ? `/api/gcis/${customerIdentifier}` : null,
    {
      onError: () => {
        if (isSubmitted)
          void triggerValidation([
            "invoice.customerAddr",
            "invoice.customerName",
          ]);
      },
      onSuccess: (data) =>
        fillBusinessInfo(data, { shouldValidate: isSubmitted }),
      shouldRetryOnError: false,
    },
  );

  const businessInfoErrorMessage =
    !!businessInfoError &&
    !customerName.trim() &&
    getErrorMessage(businessInfoError);
  const isBusinessInfoNotFound =
    !!businessInfoErrorMessage && businessInfoError?.status === 404;

  return (
    <>
      <ListRadioGroup
        error={!!errors.invoice?.type}
        helperText={errors.invoice?.type?.message}
        inputRef={register("invoice.type").ref}
        label={tOrder("checkout.invoice.title")}
        onChange={(_, value) =>
          setValue("invoice.type", value as InvoiceType, {
            shouldValidate: isSubmitted,
          })
        }
        options={INVOICE_TYPES.map(({ icon: Icon, type }) => ({
          icon: <Icon fontSize="small" />,
          label: tOrder(`checkout.invoice.${type}`),
          value: type,
        }))}
        value={invoiceType || ""}
      />
      {invoiceType === "personal" && (
        <TextField
          error={!!errors.invoice?.carrierType}
          fullWidth
          helperText={errors.invoice?.carrierType?.message}
          label={tOrder("checkout.invoice.carrierType.label")}
          onChange={(e) => {
            const nextCarrierType = e.target.value as CarrierType;
            setValue(
              "invoice.carrierNum",
              (nextCarrierType === lastInvoice?.carrierType &&
                lastInvoice.carrierNum) ||
                "",
            );
            clearErrors("invoice.carrierNum");
            setValue("invoice.carrierType", nextCarrierType, {
              shouldValidate: isSubmitted,
            });
          }}
          required
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: (selected) =>
                selected ? (
                  tOrder(`checkout.invoice.${selected as CarrierType}`)
                ) : (
                  <em>{tOrder("checkout.invoice.carrierType.placeholder")}</em>
                ),
            },
          }}
          value={carrierType}
        >
          <MenuItem disabled value="">
            <em>{tOrder("checkout.invoice.carrierType.placeholder")}</em>
          </MenuItem>
          {CARRIER_TYPES.map((type) => (
            <MenuItem key={type} value={type}>
              {tOrder(`checkout.invoice.${type}`)}
            </MenuItem>
          ))}
        </TextField>
      )}
      {invoiceType === "personal" &&
        (carrierType === "mobile" || carrierType === "certificate") && (
          <TextField
            error={!!errors.invoice?.carrierNum}
            fullWidth
            helperText={errors.invoice?.carrierNum?.message}
            key={carrierType}
            label={tOrder("checkout.invoice.carrierNum")}
            required
            slotProps={{
              input: {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                inputComponent: TextMaskCustom as any,
                inputProps: {
                  mask:
                    carrierType === "mobile" ? "/*******" : "aa00000000000000",
                  placeholder:
                    carrierType === "mobile" ? "/AB12345" : "AB12345678901234",
                  uppercase: true,
                },
              },
            }}
            {...register("invoice.carrierNum")}
          />
        )}
      {invoiceType === "company" && (
        <>
          <TextField
            error={
              !!errors.invoice?.customerIdentifier || isBusinessInfoNotFound
            }
            fullWidth
            helperText={
              [
                errors.invoice?.customerIdentifier?.message ||
                  businessInfoErrorMessage,
                (!customerIdentifier || isBusinessInfoNotFound) &&
                  tOrder("checkout.invoice.customerIdentifier.hint", {
                    personal: tOrder("checkout.invoice.personal"),
                  }),
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
            label={tOrder("checkout.invoice.customerIdentifier.label")}
            required
            slotProps={{
              input: {
                endAdornment: isBusinessInfoLoading && (
                  <CircularProgress size={20} />
                ),
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                inputComponent: TextMaskCustom as any,
                inputProps: {
                  inputMode: "numeric",
                  mask: "00000000",
                  placeholder: "12345675",
                },
              },
            }}
            {...register("invoice.customerIdentifier", {
              onChange: (event) => {
                const nextIdentifier = event.target.value;
                if (isSubmitted || BUSINESS_NUMBER_PATTERN.test(nextIdentifier))
                  void triggerValidation("invoice.customerIdentifier");
                else clearErrors("invoice.customerIdentifier");
                if (
                  !isValidBusinessNumber(nextIdentifier) ||
                  nextIdentifier === businessInfoIdentifier
                )
                  return;
                setBusinessInfoIdentifier(nextIdentifier);
                const nextBusinessInfo: BusinessInfoResponse | undefined =
                  cache.get(`/api/gcis/${nextIdentifier}`)?.data;
                if (nextBusinessInfo)
                  return fillBusinessInfo(nextBusinessInfo, {
                    shouldValidate: isSubmitted,
                  });
                // 查詢結果回來前不驗證，否則送出過後會先閃出必填錯誤
                fillBusinessInfo(
                  { address: "", name: "" },
                  { shouldValidate: false },
                );
                clearErrors(["invoice.customerAddr", "invoice.customerName"]);
              },
            })}
          />
          {shouldFetch && (
            <>
              <TextField
                error={!!errors.invoice?.customerName}
                fullWidth
                helperText={errors.invoice?.customerName?.message}
                label={tOrder("checkout.invoice.customerName")}
                required
                slotProps={{
                  htmlInput: { maxLength: CUSTOMER_NAME_MAX_LENGTH },
                  input: {
                    readOnly:
                      !businessInfoError &&
                      (businessInfo?.name.trim().length ?? 0) <=
                        CUSTOMER_NAME_MAX_LENGTH,
                  },
                  // https://mui.com/material-ui/react-text-field/#shrink
                  inputLabel: { shrink: !!customerName || undefined },
                }}
                {...register("invoice.customerName")}
              />
              <TextField
                error={!!errors.invoice?.customerAddr}
                fullWidth
                helperText={errors.invoice?.customerAddr?.message}
                label={tOrder("checkout.invoice.customerAddr")}
                required
                slotProps={{
                  htmlInput: { maxLength: CUSTOMER_ADDR_MAX_LENGTH },
                  input: {
                    readOnly:
                      !businessInfoError &&
                      (businessInfo?.address.trim().length ?? 0) <=
                        CUSTOMER_ADDR_MAX_LENGTH,
                  },
                  inputLabel: { shrink: !!customerAddr || undefined },
                }}
                {...register("invoice.customerAddr")}
              />
            </>
          )}
        </>
      )}
      {invoiceType === "donate" && (
        <DonateCodeAutocomplete
          error={!!errors.invoice?.donateCode}
          helperText={errors.invoice?.donateCode?.message}
          label={tOrder("checkout.invoice.donateCode.label")}
          placeholder={tOrder("checkout.invoice.donateCode.placeholder")}
          required
          value={donateCode}
          {...register("invoice.donateCode")}
        />
      )}
    </>
  );
};

export default InvoiceFields;
