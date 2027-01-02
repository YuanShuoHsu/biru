import { cacheLife } from "next/cache";
import { getLocale } from "next-intl/server";
import { cache } from "react";

import { clientIpHeaders } from "./clientIp";
import { type FetchError, fetcher, settle } from "./fetcher";
import { canPlaceTrialOrder } from "./trialOrders";

import { redirect } from "@/i18n/navigation";

import type {
  OrganizationResponse,
  OrganizationTeamMember,
} from "@/types/organizations";

export const getOrganization = cache(
  async (slug: OrganizationResponse["slug"]) =>
    fetcher<OrganizationResponse>(`/api/organizations/${slug}`, {
      headers: await clientIpHeaders(),
    }),
);

export const getOrganizations = async () => {
  "use cache";
  cacheLife("storefront");

  return fetcher<OrganizationResponse[]>("/api/organizations");
};

export const getOpenOrganizations = async () =>
  (await getOrganizations()).filter(({ closedAt }) => !closedAt);

// 清單有快取，剛開的門市會晚一點才出現；正在看的這間改用即時資料
export const withCurrentOrganization = async (
  organizations: OrganizationResponse[],
  organizationSlug: OrganizationResponse["slug"],
) => {
  const { data: current } = await settle(getOrganization(organizationSlug));
  if (!current || current.closedAt) return organizations;

  return organizations.some(({ id }) => id === current.id)
    ? organizations.map((organization) =>
        organization.id === current.id ? current : organization,
      )
    : [...organizations, current];
};

// 只有一間而且畫面已經是「即將開幕」卡片時，門市選單只會重複店名
export const isOnlyStoreUnopened = async (
  organizations: OrganizationResponse[],
) =>
  organizations.length === 1 &&
  organizations[0].comingSoon &&
  !(await canPlaceTrialOrder(organizations[0].slug));

// 門市清單有快取，剛移除的門市還會留在裡面；正式環境的快取錯誤不會帶狀態碼，在這裡就先分出來
export const getOrganizationTeam = async (
  slug: OrganizationResponse["slug"],
) => {
  "use cache";
  cacheLife("storefront");

  try {
    return await fetcher<OrganizationTeamMember[]>(
      `/api/organizations/${slug}/team`,
    );
  } catch (error) {
    if ((error as FetchError).status === 404) return null;

    throw error;
  }
};

// 印在桌上與門口的 QR 不會重印，店家改 slug 後舊網址要轉到現行網址並保留桌號等參數
export const redirectToCurrentSlug = async (
  organization: OrganizationResponse,
  organizationSlug: OrganizationResponse["slug"],
  pathname: (slug: OrganizationResponse["slug"]) => string,
  searchParams: Record<string, string | string[] | undefined> = {},
) => {
  if (organization.slug === organizationSlug) return;

  const query = new URLSearchParams(
    Object.entries(searchParams).flatMap(([key, value]) =>
      [value ?? []].flat().map((item) => [key, item]),
    ),
  );
  const target = pathname(organization.slug);

  redirect({
    href: query.size ? `${target}?${query}` : target,
    locale: await getLocale(),
  });
};
