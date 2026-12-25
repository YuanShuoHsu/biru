import useSWRMutation from "swr/mutation";

import type {
  CheckBarcodeEcpayDto,
  CheckBarcodeEcpayResponse,
} from "@/types/ecpay";

import type { CustomerInvoiceFormValues } from "@/utils/customerInvoice";
import { sendRequest } from "@/utils/fetcher";

export const useCheckMobileCarrier = (organizationSlug: string) => {
  const { trigger } = useSWRMutation(
    "/api/ecpay/check-barcode",
    sendRequest<CheckBarcodeEcpayResponse, CheckBarcodeEcpayDto>(),
    { onError: () => {} },
  );

  return async ({
    carrierNum,
    carrierType,
    type,
  }: CustomerInvoiceFormValues["invoice"]) => {
    if (type !== "personal" || carrierType !== "mobile") return true;

    const barcode = await trigger({
      barCode: carrierNum,
      organizationSlug,
    }).catch(() => null);

    return !barcode || barcode.isExist;
  };
};
