import { randomUUID } from "node:crypto";

import type { Admin } from "./menuItems";

// 兩個瀏覽器共用同一個後端，每個測試用自己的合作對象和碼。分潤 10%，新客 20%
export const createPartner = async ({ send }: Admin, terms: object = {}) => {
  const id = randomUUID().slice(0, 8).toUpperCase();
  const name = `E2E ${id}`;
  const code = `E2E${id}`;
  const plan = await send<{ id: string }>("post", "/partner-commission-plans", {
    commissionType: "percentage",
    commissionValue: 10,
    name,
    newCustomerCommissionValue: 20,
  });
  const partner = await send<{ id: string }>("post", "/partners", {
    commissionPlanId: plan.id,
    name,
  });
  await send("post", `/partners/${partner.id}/codes`, {
    code,
    discountType: "fixed",
    discountValue: 20,
    ...terms,
  });
  const { token } = await send<{ token: string }>(
    "post",
    `/partners/${partner.id}/results-link`,
    {},
  );

  return {
    claimPath: claimPath(code),
    code,
    id: partner.id,
    name,
    resultsPath: `/zh-TW/partner-results?token=${token}`,
  };
};

export const claimPath = (code: string) =>
  `/zh-TW/auth/coupons/claim?code=${code}`;
