import { Skeleton } from "@mui/material";

const AuthMemberTierLoading = () => (
  <>
    <Skeleton aria-busy height={450} variant="rounded" />
    <Skeleton height={110} variant="rounded" />
    <Skeleton height={430} variant="rounded" />
    <Skeleton height={470} variant="rounded" />
  </>
);

export default AuthMemberTierLoading;
