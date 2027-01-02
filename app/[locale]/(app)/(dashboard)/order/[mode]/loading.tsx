"use client";

import { useParams } from "next/navigation";

import OrderModeOrganizationSlugCartLoading from "./[organizationSlug]/(stepper)/cart/loading";
import OrderModeOrganizationSlugCheckoutLoading from "./[organizationSlug]/(stepper)/checkout/loading";
import OrderModeOrganizationSlugCompleteLoading from "./[organizationSlug]/(stepper)/complete/loading";
import StepperLayout from "./[organizationSlug]/(stepper)/StepperLayout";
import OrderModeOrganizationSlugLoading from "./[organizationSlug]/loading";

import { useOrderPath } from "@/hooks/useOrderPath";

import { usePathname } from "@/i18n/navigation";

import type { RouteParams } from "@/types/routeParams";

// 門市的 layout 要等菜單，等待時顯示的是這一層，所以在這裡依網址選骨架
const OrderModeLoading = () => {
  const { organizationSlug } =
    useParams<Partial<RouteParams<"organizationSlug">>>();
  const orderPath = useOrderPath();
  const pathname = usePathname();

  if (!organizationSlug) return null;

  const StepLoading = {
    [`${orderPath}/cart`]: OrderModeOrganizationSlugCartLoading,
    [`${orderPath}/checkout`]: OrderModeOrganizationSlugCheckoutLoading,
    [`${orderPath}/complete`]: OrderModeOrganizationSlugCompleteLoading,
  }[pathname];
  if (!StepLoading) return <OrderModeOrganizationSlugLoading />;

  return (
    <StepperLayout>
      <StepLoading />
    </StepperLayout>
  );
};

export default OrderModeLoading;
