import { query } from "@/constants/query";

import { getHref } from "@/utils/href";

export const partnerOfferHref = (code: string) =>
  getHref("/vouchers/claim", { [query.code]: code });
