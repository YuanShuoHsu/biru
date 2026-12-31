import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActionStack, ButtonStack, StyledStack } from "./styled";

import ErrorAlert from "@/components/ErrorAlert";
import JsonLd from "@/components/JsonLd";
import OrderMenuContent from "@/components/OrderMenuContent";
import OrderPartySizePrompt from "@/components/OrderPartySizePrompt";
import OrderPartySizeTextField from "@/components/OrderPartySizeTextField";
import OrderPickupPaymentChip from "@/components/OrderPickupPaymentChip";
import OrderQrInvalidCard from "@/components/OrderQrInvalidCard";
import OrderStoreStatus from "@/components/OrderStoreStatus";
import OrderTableNumberChip from "@/components/OrderTableNumberChip";
import PrepaidPlansCard from "@/components/PrepaidPlansCard";
import ReservationTableNotice from "@/components/ReservationTableNotice";
import ServiceCallCard from "@/components/ServiceCallCard";
import SharedCartActions from "@/components/SharedCartActions";
import StoreInfoButton from "@/components/StoreInfoButton";
import StoreOpeningNotice from "@/components/StoreOpeningNotice";
import TierRetentionAlert from "@/components/TierRetentionAlert";
import UnpaidOrderAlert from "@/components/UnpaidOrderAlert";
import WaitlistTableSeat from "@/components/WaitlistTableSeat";

import { API_ORDER_MODE, ORDER_MODE } from "@/constants/orderMode";
import { PARTY_SIZE_MAX } from "@/constants/partySize";
import { FEATURED_LIMIT } from "@/constants/tab";

import type { Locale } from "@/i18n/routing";

import type { OrderMode } from "@/types/orderMode";
import type { FrequentItem, PrepEstimate } from "@/types/orders";
import type { Organization } from "@/types/organizations";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { buildCafeOrCoffeeShop } from "@/utils/jsonLd";
import { buildMetadata } from "@/utils/metadata";
import { hasOrderAccess } from "@/utils/orderQrSession";
import { getOrganization, redirectToCurrentSlug } from "@/utils/organizations";
import { getPrepaidPlans } from "@/utils/prepaidPlans";
import { getSession } from "@/utils/session";
import { canPlaceTrialOrder } from "@/utils/trialOrders";

interface OrderModeOrganizationSlugPageProps {
  params: Promise<{
    locale: Locale;
    mode: string;
    organizationSlug: Organization["slug"];
  }>;
  searchParams: Promise<{
    partySize?: string;
    tableNumber?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: OrderModeOrganizationSlugPageProps): Promise<Metadata> => {
  const { locale, mode, organizationSlug } = await params;

  const { data: organization } = await settle(
    getOrganization(organizationSlug),
  );
  if (!organization) return {};

  if (mode !== ORDER_MODE.Pickup)
    return { robots: { follow: true, index: false }, title: organization.name };

  const tMetadata = await getTranslations({ locale, namespace: "metadata" });

  return buildMetadata({
    description: tMetadata("organization.description", {
      name: organization.name,
    }),
    locale,
    pathname: `/order/${ORDER_MODE.Pickup}/${organizationSlug}`,
    title: organization.name,
  });
};

const getFrequentItems = async (
  organizationSlug: Organization["slug"],
  mode: string,
): Promise<FrequentItem[]> => {
  const apiMode = API_ORDER_MODE[mode as OrderMode];
  if (!apiMode || !(await getSession())) return [];

  return fetcher<FrequentItem[]>(
    `/api/users/me/frequent-items?${new URLSearchParams({
      limit: String(FEATURED_LIMIT),
      mode: apiMode,
      organizationSlug,
    })}`,
    {
      headers: {
        cookie: (await cookies()).toString(),
        ...(await clientIpHeaders()),
      },
    },
  ).catch(() => []);
};

const OrderModeOrganizationSlugPage = async ({
  params,
  searchParams,
}: OrderModeOrganizationSlugPageProps) => {
  const [{ locale, mode, organizationSlug }, query] = await Promise.all([
    params,
    searchParams,
  ]);
  const { partySize, tableNumber } = query;

  const { data: organization, error } = await settle(
    getOrganization(organizationSlug),
  );
  if (error?.status === 404) notFound();
  if (error) return <ErrorAlert />;

  await redirectToCurrentSlug(
    organization,
    organizationSlug,
    (slug) => `/order/${mode}/${slug}`,
    query,
  );
  if (organization.closedAt) return notFound();
  if (organization.comingSoon && !(await canPlaceTrialOrder(organization.slug)))
    return <StoreOpeningNotice organization={organization} />;

  const [
    { data: canOrder, error: accessError },
    prepEstimate,
    frequentItems,
    prepaidPlans,
  ] = await Promise.all([
    settle(hasOrderAccess(organization.slug, mode, tableNumber)),
    fetcher<PrepEstimate>(
      `/api/organizations/${organization.slug}/orders/prep-estimate`,
      { headers: await clientIpHeaders() },
    ).catch(() => null),
    getFrequentItems(organization.slug, mode),
    getPrepaidPlans(organization.slug).catch(() => []),
  ]);
  if (accessError) return <ErrorAlert />;
  if (!canOrder)
    return <OrderQrInvalidCard organizationSlug={organization.slug} />;

  const storeStatus = (
    <OrderStoreStatus
      initialEstimate={prepEstimate}
      isPickup={mode === ORDER_MODE.Pickup}
      organization={organization}
    />
  );

  const prepaidPlansCard = prepaidPlans.length > 0 && (
    <PrepaidPlansCard organizationSlug={organization.slug} />
  );

  if (mode !== ORDER_MODE.DineIn)
    return (
      <>
        {mode === ORDER_MODE.Pickup && (
          <JsonLd data={buildCafeOrCoffeeShop(organization, locale)} />
        )}
        <ActionStack direction="row">
          {storeStatus}
          {mode === ORDER_MODE.Pickup && <OrderPickupPaymentChip />}
        </ActionStack>
        <ButtonStack direction="row">
          {mode === ORDER_MODE.Pickup && (
            <StoreInfoButton organization={organization} />
          )}
          <SharedCartActions />
        </ButtonStack>
        <UnpaidOrderAlert organizationSlug={organization.slug} />
        <Suspense>
          <TierRetentionAlert />
        </Suspense>
        {prepaidPlansCard}
        <OrderMenuContent frequentItems={frequentItems} />
      </>
    );

  const isValidTableNumber = !!tableNumber && /^[1-9]\d*$/.test(tableNumber);

  if (!isValidTableNumber) return notFound();

  if (!partySize) {
    return (
      <>
        <WaitlistTableSeat organizationSlug={organization.slug} />
        <ReservationTableNotice organizationSlug={organization.slug} />
        <ActionStack direction="row">
          <OrderTableNumberChip tableNumber={tableNumber} />
          <ServiceCallCard organizationSlug={organization.slug} />
        </ActionStack>
        <OrderPartySizePrompt />
      </>
    );
  }

  const partySizeNum = Number(partySize);
  const isValidPartySize =
    /^[1-9]\d*$/.test(partySize) &&
    partySizeNum >= 1 &&
    partySizeNum <= PARTY_SIZE_MAX;

  if (!isValidPartySize) return notFound();

  return (
    <>
      <ReservationTableNotice organizationSlug={organization.slug} />
      <StyledStack direction="row">
        <OrderTableNumberChip tableNumber={tableNumber} />
        <OrderPartySizeTextField partySize={partySize} />
      </StyledStack>
      <ActionStack direction="row">{storeStatus}</ActionStack>
      <ButtonStack direction="row">
        <ServiceCallCard organizationSlug={organization.slug} />
        <SharedCartActions />
      </ButtonStack>
      <UnpaidOrderAlert organizationSlug={organization.slug} />
      <Suspense>
        <TierRetentionAlert />
      </Suspense>
      {prepaidPlansCard}
      <OrderMenuContent frequentItems={frequentItems} />
    </>
  );
};

export default OrderModeOrganizationSlugPage;
