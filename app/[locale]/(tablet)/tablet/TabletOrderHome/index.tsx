"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { ORDER_MODE } from "@/constants/orderMode";
import { TABLET_PATH } from "@/constants/tablet";

import { LocalMall, Restaurant } from "@mui/icons-material";
import {
  Button,
  Card,
  CardActionArea,
  CardContent,
  Grid,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useRouter } from "@/i18n/navigation";

import type { CurrentTabletResponse } from "@/types/tablets";

const CenterStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  alignSelf: "center",
  flex: 1,
  gap: theme.spacing(4),
  justifyContent: "center",
  maxWidth: theme.breakpoints.values.md,
  width: "100%",
}));

const StyledGrid = styled(Grid)({
  width: "100%",
});

const ModeCardContent = styled(CardContent)(({ theme }) => ({
  alignItems: "center",
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
  paddingBlock: theme.spacing(6),

  "& svg": {
    fontSize: theme.typography.h1.fontSize,
  },
}));

const TableButton = styled(Button)(({ theme }) => ({
  fontSize: theme.typography.h5.fontSize,
  paddingBlock: theme.spacing(2),
}));

interface TabletOrderHomeProps {
  tablet: CurrentTabletResponse;
}

const TabletOrderHome = ({ tablet }: TabletOrderHomeProps) => {
  const [isSelectingTable, setIsSelectingTable] = useState(false);

  const router = useRouter();

  const tOrder = useTranslations("order");
  const tTablet = useTranslations("tablet");

  const tableCount = tablet.dineInTableCount ?? 0;

  const openMenu = (mode: string, query = "") =>
    router.push(
      `${TABLET_PATH}/order/${mode}/${tablet.organizationSlug}${query}`,
    );

  if (isSelectingTable)
    return (
      <CenterStack>
        <Typography align="center" component="h1" variant="h4">
          {tTablet("home.tableNumber")}
        </Typography>
        <StyledGrid container spacing={2}>
          {Array.from({ length: tableCount }, (_, index) => index + 1).map(
            (tableNumber) => (
              <Grid key={tableNumber} size={{ xs: 4, sm: 3, md: 2 }}>
                <TableButton
                  aria-label={tOrder("mode.dineIn.tableNumber.value", {
                    tableNumber,
                  })}
                  fullWidth
                  onClick={() =>
                    openMenu(ORDER_MODE.DineIn, `?tableNumber=${tableNumber}`)
                  }
                  variant="outlined"
                >
                  {tableNumber}
                </TableButton>
              </Grid>
            ),
          )}
        </StyledGrid>
        <Button onClick={() => setIsSelectingTable(false)} size="large">
          {tTablet("home.back")}
        </Button>
      </CenterStack>
    );

  return (
    <CenterStack>
      <Typography align="center" component="h1" variant="h4">
        {tTablet("home.title")}
      </Typography>
      <StyledGrid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Card variant="outlined">
            <CardActionArea
              disabled={!tableCount}
              onClick={() => setIsSelectingTable(true)}
            >
              <ModeCardContent>
                <Restaurant color={tableCount ? "primary" : "disabled"} />
                <Typography
                  color={tableCount ? undefined : "textDisabled"}
                  variant="h4"
                >
                  {tOrder("mode.dineIn.label")}
                </Typography>
              </ModeCardContent>
            </CardActionArea>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Card variant="outlined">
            <CardActionArea onClick={() => openMenu(ORDER_MODE.Counter)}>
              <ModeCardContent>
                <LocalMall color="primary" />
                <Typography variant="h4">
                  {tOrder("mode.counter.label")}
                </Typography>
              </ModeCardContent>
            </CardActionArea>
          </Card>
        </Grid>
      </StyledGrid>
    </CenterStack>
  );
};

export default TabletOrderHome;
