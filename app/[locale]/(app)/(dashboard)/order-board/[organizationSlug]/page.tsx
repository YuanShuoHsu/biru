import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import ErrorAlert from "@/components/ErrorAlert";
import OrderPrepEstimateChip from "@/components/OrderPrepEstimateChip";
import StoreOpeningNotice from "@/components/StoreOpeningNotice";

import type { Locale } from "@/i18n/routing";

import type { OrderBoardItem, PrepEstimate } from "@/types/orders";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { getOrganization, redirectToCurrentSlug } from "@/utils/organizations";
import { canPlaceTrialOrder } from "@/utils/trialOrders";

import OrderBoard from ".";

interface OrderBoardPageProps {
  params: Promise<{ locale: Locale; organizationSlug: string }>;
}

export const generateMetadata = async ({
  params,
}: OrderBoardPageProps): Promise<Metadata> => {
  const { locale, organizationSlug } = await params;
  const [tOrder, { data: organization }] = await Promise.all([
    getTranslations({ locale, namespace: "order" }),
    settle(getOrganization(organizationSlug)),
  ]);

  return {
    title: tOrder("board.title", {
      organizationName: organization?.name || organizationSlug,
    }),
  };
};

const OrderBoardPage = async ({ params }: OrderBoardPageProps) => {
  const { organizationSlug } = await params;

  const [
    { data: organization, error },
    { data: items, error: itemsError },
    prepEstimate,
  ] = await Promise.all([
    settle(getOrganization(organizationSlug)),
    settle(
      fetcher<OrderBoardItem[]>(
        `/api/organizations/${organizationSlug}/orders/board`,
        { headers: await clientIpHeaders() },
      ),
    ),
    fetcher<PrepEstimate>(
      `/api/organizations/${organizationSlug}/orders/prep-estimate`,
      { headers: await clientIpHeaders() },
    ).catch(() => null),
  ]);
  if (error?.status === 404) notFound();
  if (error) return <ErrorAlert />;

  await redirectToCurrentSlug(
    organization,
    organizationSlug,
    (slug) => `/order-board/${slug}`,
  );

  if (organization.closedAt) notFound();
  if (organization.comingSoon && !(await canPlaceTrialOrder(organization.slug)))
    return <StoreOpeningNotice organization={organization} />;
  if (itemsError) return <ErrorAlert />;

  return (
    <OrderBoard items={items} organization={organization}>
      <OrderPrepEstimateChip
        initialEstimate={prepEstimate}
        organizationSlug={organization.slug}
      />
    </OrderBoard>
  );
};

export default OrderBoardPage;
