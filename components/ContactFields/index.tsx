"use client";

import { useTranslations } from "next-intl";
import { useFormContext, useWatch } from "react-hook-form";

import CountryAutocomplete from "@/components/CountryAutocomplete";
import TextMaskCustom from "@/components/TextMaskCustom";

import { Grid, TextField } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useTablet } from "@/providers/tablet-provider";

import type { CustomerInvoiceFormValues } from "@/utils/customerInvoice";
import { getPhoneFormatting } from "@/utils/countries";

const StyledGrid = styled(Grid)({
  width: "100%",
});

interface ContactFieldsProps {
  eitherContactAccepted: boolean;
  emailRequired: boolean;
  hideName?: boolean;
  telephoneRequired: boolean;
}

const ContactFields = ({
  eitherContactAccepted,
  emailRequired,
  hideName = false,
  telephoneRequired,
}: ContactFieldsProps) => {
  const tablet = useTablet();

  const {
    control,
    formState: { errors, isSubmitted },
    register,
    setValue,
    trigger: triggerValidation,
  } = useFormContext<CustomerInvoiceFormValues>();

  const [countryCode, email, telephone] = useWatch({
    control,
    name: ["customer.countryCode", "customer.email", "customer.telephone"],
  });

  const { mask, placeholder } = getPhoneFormatting(countryCode);

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  return (
    <>
      {!hideName && (
        <TextField
          autoComplete={tablet ? "off" : "name"}
          error={!!errors.customer?.name}
          fullWidth
          helperText={errors.customer?.name?.message}
          label={tOrder("checkout.customer.name.label")}
          placeholder={tOrder("checkout.customer.name.placeholder")}
          required
          {...register("customer.name")}
        />
      )}
      <StyledGrid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <CountryAutocomplete
            error={!!errors.customer?.countryCode}
            helperText={errors.customer?.countryCode?.message}
            label={tOrder("checkout.customer.countryCode.label")}
            placeholder={tOrder("checkout.customer.countryCode.placeholder")}
            required
            value={countryCode}
            {...register("customer.countryCode")}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            {...register("customer.telephone")}
            autoComplete={tablet ? "off" : "tel"}
            error={!!errors.customer?.telephone}
            fullWidth
            helperText={errors.customer?.telephone?.message}
            label={`${tOrder("checkout.customer.telephone.label")}${telephoneRequired ? "" : ` ${tCommon("optional")}`}`}
            onChange={(e) => {
              setValue("customer.telephone", e.target.value, {
                shouldValidate: isSubmitted,
              });
              if (isSubmitted) void triggerValidation("customer.email");
            }}
            required={telephoneRequired}
            slotProps={{
              input: {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                inputComponent: TextMaskCustom as any,
                inputProps: { mask, placeholder },
              },
            }}
            type="tel"
            value={telephone}
          />
        </Grid>
      </StyledGrid>
      <TextField
        {...register("customer.email")}
        autoComplete={tablet ? "off" : "email"}
        error={!!errors.customer?.email}
        fullWidth
        helperText={
          errors.customer?.email?.message ??
          [
            eitherContactAccepted &&
              tOrder("checkout.customer.eitherContactAccepted"),
            tablet && tOrder("checkout.customer.email.memberPoints"),
          ]
            .filter(Boolean)
            .join(tCommon("middleDot"))
        }
        label={
          emailRequired
            ? tOrder("checkout.customer.email.label")
            : `${tOrder("checkout.customer.email.label")} ${tCommon("optional")}`
        }
        onChange={(e) => {
          setValue("customer.email", e.target.value, {
            shouldValidate: isSubmitted,
          });
          if (isSubmitted) void triggerValidation("customer.telephone");
        }}
        placeholder={tOrder("checkout.customer.email.placeholder")}
        required={emailRequired}
        type="email"
        value={email}
      />
    </>
  );
};

export default ContactFields;
