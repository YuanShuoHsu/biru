"use client";

import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  marginBottom: "auto",
}));

const AuthPointsLayout = ({ children }: { children: React.ReactNode }) => {
  const tAuth = useTranslations("auth");

  return (
    <StyledStack>
      <RouteTabs
        ariaLabel={tAuth("points.label")}
        tabs={[
          { path: "/auth/points/transactions" },
          { path: "/auth/points/store" },
          { path: "/auth/points/tier" },
        ]}
      />
      {children}
    </StyledStack>
  );
};

export default AuthPointsLayout;
