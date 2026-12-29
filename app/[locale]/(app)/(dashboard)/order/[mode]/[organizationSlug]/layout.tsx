import { notFound } from "next/navigation";
import { SWRConfig } from "swr";

import MenuSocketInitializer from "./MenuSocketInitializer";

import CartAnchorTemporaryDrawer from "@/components/CartAnchorTemporaryDrawer";
import ErrorAlert from "@/components/ErrorAlert";
import SharedCartNotice from "@/components/SharedCartNotice";
import TrialOrderAlert from "@/components/TrialOrderAlert";

import { MenuStoreProvider } from "@/providers/menu-store-provider";
import { SharedCartProvider } from "@/providers/shared-cart-provider";

import type { OrderMenu } from "@/types/menus";

import { clientIpHeaders } from "@/utils/clientIp";
import { fetcher, settle } from "@/utils/fetcher";
import { getOrganization } from "@/utils/organizations";
import { canPlaceTrialOrder } from "@/utils/trialOrders";

interface OrderModeOrganizationSlugLayoutProps {
  children: React.ReactNode;
  params: Promise<{
    locale: string;
    mode: string;
    organizationSlug: string;
  }>;
}

const OrderModeOrganizationSlugLayout = async ({
  children,
  params,
}: OrderModeOrganizationSlugLayoutProps) => {
  const { locale, organizationSlug } = await params;

  const { data: organization, error } = await settle(
    getOrganization(organizationSlug),
  );
  if (error?.status === 404) notFound();
  if (error) return <ErrorAlert />;

  const { data: initialMenu, error: menuError } = await settle(
    fetcher<OrderMenu | null>(
      `/api/organizations/${organization.id}/order-menu?lang=${locale}`,
      { headers: await clientIpHeaders() },
    ),
  );
  if (menuError) return <ErrorAlert />;

  const isTrial =
    organization.comingSoon && (await canPlaceTrialOrder(organization.slug));

  const fallback = {
    [`/api/organizations/${organizationSlug}`]: organization,
  };

  return (
    <SWRConfig value={{ fallback }}>
      <MenuStoreProvider initialMenu={initialMenu}>
        <SharedCartProvider organizationId={organization.id}>
          <MenuSocketInitializer organizationId={organization.id} />
          <SharedCartNotice />
          <CartAnchorTemporaryDrawer />
          {isTrial && <TrialOrderAlert />}
          {children}
        </SharedCartProvider>
      </MenuStoreProvider>
    </SWRConfig>
  );
};

export default OrderModeOrganizationSlugLayout;
