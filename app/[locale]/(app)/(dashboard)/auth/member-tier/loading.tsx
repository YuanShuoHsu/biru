import { Skeleton } from "@mui/material";

const AuthMemberTierLoading = () => (
  <>
    <Skeleton aria-busy height={230} variant="rounded" />
    <Skeleton height={450} variant="rounded" />
    <Skeleton height={130} variant="rounded" />
  </>
);

export default AuthMemberTierLoading;
