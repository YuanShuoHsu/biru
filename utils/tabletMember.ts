import type { FetchError } from "@/utils/fetcher";

export const MEMBER_BARCODE_REDEMPTIONS_URL =
  "/api/tablets/current/member-barcode-redemptions";

export const memberGrantUrl = (memberGrantId: string) =>
  `/api/tablets/current/member-grants/${memberGrantId}`;

export const isMemberGrantError = (error: unknown) =>
  !!(error as FetchError | undefined)?.info?.code?.startsWith(
    "tabletMemberGrant",
  );
