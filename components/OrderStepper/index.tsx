"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";

import HorizontalLinearStepper from "@/components/HorizontalLinearStepper";

import { useOrderPath } from "@/hooks/useOrderPath";

import type { RouteParams } from "@/types/routeParams";

interface OrderStepperProps {
  isPaymentDue?: boolean;
  prepaidPlanId?: string | null;
}

const OrderStepper = ({
  isPaymentDue = false,
  prepaidPlanId,
}: OrderStepperProps) => {
  const base = useOrderPath();
  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();
  const plansPath = `/prepaid/${organizationSlug}`;

  const tPrepaid = useTranslations("prepaid");

  const tStepper = useTranslations("order.mode.storeSlug.tableNumber.stepper");

  return (
    <HorizontalLinearStepper
      steps={[
        prepaidPlanId
          ? { label: tPrepaid("choosePlan"), path: plansPath }
          : { label: tStepper("cart.label"), path: `${base}/cart` },
        {
          label: tStepper("checkout.label"),
          path: prepaidPlanId
            ? `${plansPath}/${prepaidPlanId}`
            : `${base}/checkout`,
        },
        {
          label: tStepper(isPaymentDue ? "payment.label" : "complete.label"),
          path: `${base}/complete`,
        },
      ]}
    />
  );
};

export default OrderStepper;
