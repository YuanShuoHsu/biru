import { Skeleton } from "@mui/material";

const AuthPointsTierLoading = () => (
  <>
    <Skeleton aria-busy height={600} variant="rounded" />
    <Skeleton height={130} variant="rounded" />
  </>
);

export default AuthPointsTierLoading;
