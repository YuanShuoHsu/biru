// https://github.com/vercel/next.js/tree/canary/examples/i18n-routing
// https://nextjs.org/docs/app/building-your-application/routing/internationalization
// https://nextjs.org/docs/app/api-reference/file-conventions/proxy

// https://next-intl.dev/docs/getting-started/app-router
// https://next-intl.dev/docs/routing/middleware

import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { query } from "./constants/query";

import { routing } from "./i18n/routing";
import { authClient } from "./lib/auth-client";

import { forwardClientIpHeaders } from "./utils/clientIp";

const handleI18nRouting = createMiddleware(routing);

export const proxy = async (request: NextRequest) => {
  const { pathname } = request.nextUrl;

  const locale = routing.locales.find(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`,
  );

  const response = handleI18nRouting(request);

  if (!locale) return response;

  const isMaintenanceMode = process.env.NEXT_PUBLIC_MAINTENANCE === "true";
  const isMaintenancePath = pathname === `/${locale}/maintenance`;

  if (isMaintenanceMode) {
    if (isMaintenancePath) return response;

    return NextResponse.redirect(
      new URL(`/${locale}/maintenance`, request.url),
    );
  }

  if (isMaintenancePath)
    return NextResponse.redirect(new URL(`/${locale}`, request.url));

  const { searchParams } = request.nextUrl;
  const isInvitation =
    (pathname === `/${locale}/auth/referral` && searchParams.has(query.ref)) ||
    (pathname === `/${locale}/auth/coupons/claim` &&
      searchParams.has(query.code));

  const isAccountPage = [
    `/${locale}/auth/coupons`,
    `/${locale}/auth/delete-account`,
    `/${locale}/auth/member-barcode`,
    `/${locale}/auth/member-tier`,
    `/${locale}/auth/orders`,
    `/${locale}/auth/points`,
    `/${locale}/auth/prepaid-tickets`,
    `/${locale}/auth/referral`,
    `/${locale}/auth/settings`,
    `/${locale}/auth/tablet-approval`,
  ].some((prefix) => pathname.startsWith(prefix));

  if (isAccountPage && !isInvitation) {
    const { data: session, error } = await authClient.getSession({
      fetchOptions: {
        headers: {
          ...Object.fromEntries(request.headers),
          ...forwardClientIpHeaders(request.headers),
        },
      },
    });

    if (error) return response;

    if (!session) {
      const redirectTo =
        pathname.slice(`/${locale}`.length) + request.nextUrl.search;
      const url = new URL(`/${locale}/auth/sign-in`, request.url);
      if (redirectTo) url.searchParams.set(query.redirectTo, redirectTo);

      return NextResponse.redirect(url);
    }
  }

  return response;
};

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
