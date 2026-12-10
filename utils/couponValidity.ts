export const couponValidUntil = (
  validThrough?: string | null,
  expiresAt?: string | null,
) => {
  const ends: number[] = [];
  if (validThrough) ends.push(new Date(validThrough).getTime());
  // expiresAt 當下即失效，最後可用的是前一刻
  if (expiresAt) ends.push(new Date(expiresAt).getTime() - 1);

  return ends.length > 0 ? new Date(Math.min(...ends)) : null;
};
