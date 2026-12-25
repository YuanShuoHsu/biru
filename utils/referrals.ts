import { query } from "@/constants/query";

import { getHref } from "@/utils/href";

export const REFERRAL_CODE_MAX_LENGTH = 32;
const REFERRAL_PATH = "/auth/referral";

export const referralHref = (code: string, redirectTo?: string) =>
  getHref(REFERRAL_PATH, {
    [query.ref]: code,
    [query.redirectTo]: redirectTo,
  });

export const parseReferralHref = (href = "") => {
  const [pathname, search] = href.split("?");
  const params = new URLSearchParams(search);
  const code = pathname === REFERRAL_PATH ? params.get(query.ref) : null;

  return code
    ? { code, redirectTo: params.get(query.redirectTo) ?? undefined }
    : { code: "", redirectTo: href || undefined };
};
