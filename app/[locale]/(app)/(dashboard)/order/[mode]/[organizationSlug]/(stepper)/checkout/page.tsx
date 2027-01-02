import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import OrderModeOrganizationSlugCheckout from ".";
import { ActionStack } from "../../styled";

import ErrorAlert from "@/components/ErrorAlert";
import OrderQrInvalidCard from "@/components/OrderQrInvalidCard";
import OrderStoreStatus from "@/components/OrderStoreStatus";
import StoreOpeningNotice from "@/components/StoreOpeningNotice";

import { API_ORDER_MODE, ORDER_MODE } from "@/constants/orderMode";

import type { Locale } from "@/i18n/routing";

import type { OrderMode } from "@/types/orderMode";

import { getCheckoutDefaults } from "@/utils/checkoutDefaults";
import { settle } from "@/utils/fetcher";
import { hasOrderAccess } from "@/utils/orderQrSession";
import { getOrganization, redirectToCurrentSlug } from "@/utils/organizations";
import { getPaymentMethods } from "@/utils/paymentMethods";
import { getPrepEstimate } from "@/utils/prepEstimate";
import { canPlaceTrialOrder } from "@/utils/trialOrders";

interface OrderModeOrganizationSlugCheckoutPageProps {
  params: Promise<{ locale: Locale; mode: string; organizationSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = async ({
  params,
}: OrderModeOrganizationSlugCheckoutPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tOrder = await getTranslations({ locale, namespace: "order" });

  return {
    title: tOrder("mode.storeSlug.tableNumber.stepper.checkout.label"),
  };
};

const OrderModeOrganizationSlugCheckoutPage = async ({
  params,
  searchParams,
}: OrderModeOrganizationSlugCheckoutPageProps) => {
  const [{ mode, organizationSlug }, query] = await Promise.all([
    params,
    searchParams,
  ]);

  const { data: organization, error } = await settle(
    getOrganization(organizationSlug),
  );
  if (error?.status === 404) notFound();
  if (error) return <ErrorAlert />;

  await redirectToCurrentSlug(
    organization,
    organizationSlug,
    (slug) => `/order/${mode}/${slug}/checkout`,
    query,
  );
  if (organization.closedAt) return notFound();
  if (organization.comingSoon && !(await canPlaceTrialOrder(organization.slug)))
    return <StoreOpeningNotice organization={organization} />;

  const { data: canOrder, error: accessError } = await settle(
    hasOrderAccess(organization.slug, mode, query.tableNumber),
  );
  if (accessError) return <ErrorAlert />;
  if (!canOrder)
    return <OrderQrInvalidCard organizationSlug={organization.slug} />;

  const isPickup = mode === ORDER_MODE.Pickup;

  const [
    { data: paymentMethods, error: paymentMethodsError },
    checkoutDefaults,
    prepEstimate,
  ] = await Promise.all([
    settle(
      getPaymentMethods(organization.slug, API_ORDER_MODE[mode as OrderMode]),
    ),
    getCheckoutDefaults(),
    isPickup ? null : getPrepEstimate(organization.slug),
  ]);
  if (paymentMethodsError) return <ErrorAlert />;

  return (
    <>
      {!isPickup && (
        <ActionStack direction="row">
          <OrderStoreStatus
            initialEstimate={prepEstimate}
            organization={organization}
          />
        </ActionStack>
      )}
      <OrderModeOrganizationSlugCheckout
        checkoutDefaults={checkoutDefaults}
        organization={organization}
        paymentMethods={paymentMethods}
      />
    </>
  );
};

export default OrderModeOrganizationSlugCheckoutPage;
