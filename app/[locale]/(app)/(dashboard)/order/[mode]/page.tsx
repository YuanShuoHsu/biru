import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import ErrorAlert from "@/components/ErrorAlert";
import OrderStoreCards from "@/components/OrderStoreCards";
import StoreOpeningNotice from "@/components/StoreOpeningNotice";

import { ORDER_MODE } from "@/constants/orderMode";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { buildMetadata } from "@/utils/metadata";
import { getOpenOrganizations } from "@/utils/organizations";

interface OrderModePageProps {
  params: Promise<{ locale: Locale; mode: string }>;
}

export const generateMetadata = async ({
  params,
}: OrderModePageProps): Promise<Metadata> => {
  const { locale, mode } = await params;
  if (mode !== ORDER_MODE.Pickup) return {};

  const tMetadata = await getTranslations({ locale, namespace: "metadata" });
  const tOrder = await getTranslations({ locale, namespace: "order" });

  return buildMetadata({
    description: tMetadata("order.description"),
    locale,
    pathname: `/order/${ORDER_MODE.Pickup}`,
    title: tOrder("mode.pickup.label"),
  });
};

const OrderModePage = async ({ params }: OrderModePageProps) => {
  const { locale, mode } = await params;

  if (mode !== ORDER_MODE.Pickup) return notFound();

  const { data: organizations, error } = await settle(getOpenOrganizations());
  if (error) return <ErrorAlert />;
  if (!organizations.length) return <StoreOpeningNotice />;
  if (organizations.length === 1)
    redirect({ href: `/order/${mode}/${organizations[0].slug}`, locale });

  return (
    <Suspense>
      <OrderStoreCards mode={mode} organizations={organizations} />
    </Suspense>
  );
};

export default OrderModePage;
