"use client";

import { useTranslations } from "next-intl";

import HorizontalLinearStepper from "@/components/HorizontalLinearStepper";

import { useOrderPath } from "@/hooks/useOrderPath";

interface OrderStepperProps {
  isPaymentDue?: boolean;
  prepaidPlanId?: string | null;
}

const OrderStepper = ({
  isPaymentDue = false,
  prepaidPlanId,
}: OrderStepperProps) => {
  const base = useOrderPath();

  const tPrepaid = useTranslations("prepaid");

  const tStepper = useTranslations("order.mode.storeSlug.tableNumber.stepper");

  return (
    <HorizontalLinearStepper
      steps={[
        prepaidPlanId
          ? { label: tPrepaid("choosePlan"), path: "/prepaid" }
          : { label: tStepper("cart.label"), path: `${base}/cart` },
        {
          label: tStepper("checkout.label"),
          path: prepaidPlanId
            ? `/prepaid/${prepaidPlanId}`
            : `${base}/checkout`,
        },
        {
          label: tStepper(isPaymentDue ? "payment.label" : "complete.label"),
          path: prepaidPlanId ? "/prepaid/complete" : `${base}/complete`,
        },
      ]}
    />
  );
};

export default OrderStepper;
