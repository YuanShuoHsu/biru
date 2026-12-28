import { Skeleton } from "@mui/material";

const AuthPointsTransactionsLoading = () => (
  <>
    <Skeleton aria-busy height={260} variant="rounded" />
    <Skeleton height={130} variant="rounded" />
    <Skeleton height={170} variant="rounded" />
  </>
);

export default AuthPointsTransactionsLoading;
