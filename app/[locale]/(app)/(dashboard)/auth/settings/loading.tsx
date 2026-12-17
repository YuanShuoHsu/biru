import { Skeleton } from "@mui/material";

const AuthSettingsLoading = () => (
  <>
    <Skeleton aria-busy height={190} variant="rounded" />
    <Skeleton height={190} variant="rounded" />
    <Skeleton height={190} variant="rounded" />
  </>
);

export default AuthSettingsLoading;
