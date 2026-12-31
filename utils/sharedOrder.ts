const sharedOrderKey = (organizationSlug: string) =>
  `biru-shared-order:${organizationSlug}`;

export const rememberSharedOrder = (
  organizationSlug: string,
  completePath: string,
) => localStorage.setItem(sharedOrderKey(organizationSlug), completePath);

export const getSharedOrder = (organizationSlug: string) =>
  localStorage.getItem(sharedOrderKey(organizationSlug));

export const forgetSharedOrder = (
  organizationSlug: string,
  orderId: string,
) => {
  const params = new URLSearchParams(
    getSharedOrder(organizationSlug)?.split("?")[1],
  );

  if (params.get("orderId") === orderId)
    localStorage.removeItem(sharedOrderKey(organizationSlug));
};
