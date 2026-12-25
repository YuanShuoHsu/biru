import { useLocale } from "next-intl";
import useSWR from "swr";

import type { TabletMemberBenefits } from "@/types/memberBarcodes";

import type { FetchError } from "@/utils/fetcher";
import { memberGrantUrl } from "@/utils/tabletMember";

export const useTabletMemberBenefits = (memberGrantId?: string) => {
  const locale = useLocale();

  return useSWR<TabletMemberBenefits, FetchError>(
    memberGrantId
      ? `${memberGrantUrl(memberGrantId)}/benefits?lang=${locale}`
      : null,
    { onError: () => undefined, shouldRetryOnError: false },
  );
};
