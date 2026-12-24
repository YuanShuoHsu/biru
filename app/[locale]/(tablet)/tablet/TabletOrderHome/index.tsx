"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import TabletSeatClaim from "./TabletSeatClaim";
import { CenterStack } from "./styled";

import { ORDER_MODE } from "@/constants/orderMode";
import { PARTY_SIZE_MAX } from "@/constants/partySize";
import { TABLET_PATH } from "@/constants/tablet";

import { LocalMall, Restaurant } from "@mui/icons-material";
import {
  Button,
  Card,
  CardActionArea,
  CardContent,
  Grid,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useRouter } from "@/i18n/navigation";

import type { CurrentTabletResponse } from "@/types/tablets";
import type { CalledWaitlistTicket } from "@/types/waitlist";

import { fetcher } from "@/utils/fetcher";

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

const NumberButton = styled(Button)(({ theme }) => ({
  fontSize: theme.typography.h5.fontSize,
  paddingBlock: theme.spacing(2),
}));

interface NumberPickerProps {
  getLabel: (value: number) => string;
  onBack: () => void;
  onSelect: (value: number) => void;
  title: string;
  values: number[];
}

const NumberPicker = ({
  getLabel,
  onBack,
  onSelect,
  title,
  values,
}: NumberPickerProps) => {
  const tTablet = useTranslations("tablet");

  return (
    <CenterStack>
      <Typography align="center" component="h1" variant="h4">
        {title}
      </Typography>
      <StyledGrid container spacing={2}>
        {values.map((value) => (
          <Grid key={value} size={{ xs: 4, sm: 3, md: 2 }}>
            <NumberButton
              aria-label={getLabel(value)}
              fullWidth
              onClick={() => onSelect(value)}
              variant="outlined"
            >
              {value}
            </NumberButton>
          </Grid>
        ))}
      </StyledGrid>
      <Button onClick={onBack} size="large">
        {tTablet("home.back")}
      </Button>
    </CenterStack>
  );
};

const PARTY_SIZES = Array.from(
  { length: PARTY_SIZE_MAX },
  (_, index) => index + 1,
);

interface TabletOrderHomeProps {
  tablet: CurrentTabletResponse;
}

const TabletOrderHome = ({ tablet }: TabletOrderHomeProps) => {
  const [calledTickets, setCalledTickets] = useState<CalledWaitlistTicket[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isSelectingTable, setIsSelectingTable] = useState(false);
  const [tableNumber, setTableNumber] = useState<number | null>(null);

  const router = useRouter();

  const tOrder = useTranslations("order");
  const tTablet = useTranslations("tablet");

  const { tableNumbers } = tablet;
  const hasTables = tableNumbers.length > 0;

  const openMenu = (mode: string, query = "") =>
    router.push(
      `${TABLET_PATH}/order/${mode}/${tablet.organizationSlug}${query}`,
    );

  const handleDineIn = async () => {
    setIsLoading(true);
    // 讀不到候位號碼時照常點餐，入座由店員在後台處理
    setCalledTickets(
      await fetcher<CalledWaitlistTicket[]>(
        `/api/organizations/${tablet.organizationSlug}/waitlist/tickets/called`,
      ).catch(() => []),
    );
    setIsLoading(false);
    setIsSelectingTable(true);
  };

  const skipSeatClaim = () => setCalledTickets([]);

  if (tableNumber !== null)
    return (
      <NumberPicker
        getLabel={(count) =>
          tOrder("mode.dineIn.partySize.select.value", { count })
        }
        key="partySize"
        onBack={() => setTableNumber(null)}
        onSelect={(partySize) =>
          openMenu(
            ORDER_MODE.DineIn,
            `?${new URLSearchParams({
              partySize: String(partySize),
              tableNumber: String(tableNumber),
            })}`,
          )
        }
        title={tOrder("mode.dineIn.partySize.select.placeholder")}
        values={PARTY_SIZES}
      />
    );

  if (isSelectingTable && calledTickets.length)
    return (
      <TabletSeatClaim
        onBack={() => setIsSelectingTable(false)}
        onSeated={skipSeatClaim}
        onSkip={skipSeatClaim}
        onUnavailable={(ticketId) =>
          setCalledTickets((tickets) =>
            tickets.filter(({ id }) => id !== ticketId),
          )
        }
        organizationSlug={tablet.organizationSlug}
        tickets={calledTickets}
      />
    );

  if (isSelectingTable)
    return (
      <NumberPicker
        getLabel={(value) =>
          tOrder("mode.dineIn.tableNumber.value", { tableNumber: value })
        }
        key="tableNumber"
        onBack={() => setIsSelectingTable(false)}
        onSelect={(value) => {
          setTableNumber(value);
          window.scrollTo(0, 0);
        }}
        title={tTablet("home.tableNumber")}
        values={tableNumbers}
      />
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
              disabled={!hasTables || isLoading}
              onClick={handleDineIn}
            >
              <ModeCardContent>
                <Restaurant color={hasTables ? "primary" : "disabled"} />
                <Typography
                  color={hasTables ? undefined : "textDisabled"}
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
