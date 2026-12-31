import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import OrderModeOrganizationSlugComplete from "@/app/[locale]/(app)/(dashboard)/order/[mode]/[organizationSlug]/(stepper)/complete";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { OrderReceiptResponse } from "@/types/orders";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { getOrganization } from "@/utils/organizations";

interface PrepaidCompletePageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    accessToken?: string;
    orderId?: string;
    seller?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: PrepaidCompletePageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPrepaid = await getTranslations({ locale, namespace: "prepaid" });

  return { robots: { index: false }, title: tPrepaid("complete.label") };
};

const PrepaidCompletePage = async ({
  searchParams,
}: PrepaidCompletePageProps) => {
  const { accessToken, orderId, seller } = await searchParams;
  if (!orderId || !seller) return notFound();

  const reqHeaders = await headers();
  const [{ data: organization, error }, { data: order, error: orderError }] =
    await Promise.all([
      settle(getOrganization(seller)),
      settle(
        fetcher<OrderReceiptResponse>(
          `/api/organizations/${encodeURIComponent(seller)}/orders/${encodeURIComponent(orderId)}${accessToken ? `?${new URLSearchParams({ accessToken })}` : ""}`,
          {
            headers: {
              cookie: reqHeaders.get("cookie") || "",
              ...(await clientIpHeaders()),
            },
          },
        ),
      ),
    ]);
  if (error?.status === 404) notFound();
  if (error) return <ErrorAlert />;
  if (orderError && orderError.status !== 403 && orderError.status !== 404)
    return <ErrorAlert />;

  return (
    <OrderModeOrganizationSlugComplete
      key={orderId}
      order={order ?? null}
      organization={organization}
      review={undefined}
    />
  );
};

export default PrepaidCompletePage;
