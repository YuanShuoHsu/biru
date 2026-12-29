"use client";

import { useFormatter, useTranslations } from "next-intl";

import FormCard, {
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";
import {
  NameListItemText,
  RankListItem,
  RankTypography,
} from "@/components/LeaderboardList";

import { List, Typography } from "@mui/material";

import type { MyCustomerSerial } from "@/types/leaderboards";

interface CustomerSerialsProps {
  serials: MyCustomerSerial[];
}

const CustomerSerials = ({ serials }: CustomerSerialsProps) => {
  const format = useFormatter();

  const tLeaderboards = useTranslations("leaderboards");

  return (
    <FormCard>
      <StyledCardHeader
        title={
          <RankTypography color="primary" variant="h6">
            {tLeaderboards("mySerials.label")}
          </RankTypography>
        }
      />
      <StyledCardContent>
        {serials.length === 0 ? (
          <Typography color="textSecondary" variant="body2">
            {tLeaderboards("mySerials.empty")}
          </Typography>
        ) : (
          <List disablePadding>
            {serials.map(({ issuedAt, organization, serial }) => (
              <RankListItem
                disableGutters
                key={organization?.slug ?? "brand"}
                secondaryAction={
                  <RankTypography color="primary" variant="subtitle1">
                    {tLeaderboards("serial", { serial })}
                  </RankTypography>
                }
              >
                <NameListItemText
                  primary={organization?.name ?? tLeaderboards("scope.brand")}
                  secondary={format.dateTime(new Date(issuedAt), "date")}
                />
              </RankListItem>
            ))}
          </List>
        )}
      </StyledCardContent>
    </FormCard>
  );
};

export default CustomerSerials;
