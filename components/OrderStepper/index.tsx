"use client";

import { useTranslations } from "next-intl";

import HorizontalLinearStepper from "@/components/HorizontalLinearStepper";

import { useOrderPath } from "@/hooks/useOrderPath";

interface OrderStepperProps {
  isPaymentDue?: boolean;
}

const OrderStepper = ({ isPaymentDue = false }: OrderStepperProps) => {
  const base = useOrderPath();

  const tStepper = useTranslations("order.mode.storeSlug.tableNumber.stepper");

  return (
    <HorizontalLinearStepper
      steps={[
        { label: tStepper("cart.label"), path: `${base}/cart` },
        { label: tStepper("checkout.label"), path: `${base}/checkout` },
        {
          label: tStepper(isPaymentDue ? "payment.label" : "complete.label"),
          path: `${base}/complete`,
        },
      ]}
    />
  );
};

export default OrderStepper;
