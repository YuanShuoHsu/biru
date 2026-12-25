import { type APIRequestContext, expect } from "@playwright/test";

import { API_URL } from "./fixtures";

export const waitlistUrl = (slug: string) =>
  `${API_URL}/api/organizations/${slug}/waitlist`;

export const waitlistQrPath = async (
  request: APIRequestContext,
  slug: string,
) => {
  const response = await request.get(`${waitlistUrl(slug)}/qr-token`);
  expect(response.ok(), await response.text()).toBe(true);
  const { token } = (await response.json()) as { token: string };

  return `/api/organizations/${slug}/waitlist/qr?${new URLSearchParams({ token })}`;
};

export const takeWaitlistTicket = async (
  request: APIRequestContext,
  slug: string,
  phone: string,
  partySize = 2,
) => {
  const scanned = await request.get(
    `${API_URL}${await waitlistQrPath(request, slug)}`,
    { maxRedirects: 0 },
  );
  expect(scanned.status()).toBe(303);

  const response = await request.post(`${waitlistUrl(slug)}/tickets`, {
    data: {
      name: "E2E",
      partySize,
      phoneNumber: phone.replace(/^0/, "+886"),
    },
  });
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as { id: string; ticketNumber: string };
};
