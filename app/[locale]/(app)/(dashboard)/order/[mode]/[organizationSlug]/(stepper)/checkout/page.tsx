import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import OrderModeOrganizationSlugCheckout from ".";

import ErrorAlert from "@/components/ErrorAlert";
import OrderQrInvalidCard from "@/components/OrderQrInvalidCard";
import StoreOpeningNotice from "@/components/StoreOpeningNotice";

import { API_ORDER_MODE } from "@/constants/orderMode";

import type { Locale } from "@/i18n/routing";

import type { OrderMode } from "@/types/orderMode";

import { getCheckoutDefaults } from "@/utils/checkoutDefaults";
import { settle } from "@/utils/fetcher";
import { hasOrderAccess } from "@/utils/orderQrSession";
import { getOrganization, redirectToCurrentSlug } from "@/utils/organizations";
import { getPaymentMethods } from "@/utils/paymentMethods";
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

  const [
    { data: paymentMethods, error: paymentMethodsError },
    checkoutDefaults,
  ] = await Promise.all([
    settle(
      getPaymentMethods(organization.slug, API_ORDER_MODE[mode as OrderMode]),
    ),
    getCheckoutDefaults(),
  ]);
  if (paymentMethodsError) return <ErrorAlert />;

  return (
    <OrderModeOrganizationSlugCheckout
      checkoutDefaults={checkoutDefaults}
      organization={organization}
      paymentMethods={paymentMethods}
    />
  );
};

export default OrderModeOrganizationSlugCheckoutPage;
