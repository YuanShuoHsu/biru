"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import useSWR from "swr";

import TabletSeatClaim from "./TabletSeatClaim";
import { CenterStack } from "./styled";

import TabletRejoin from "@/app/[locale]/(app)/(dashboard)/waitlist/[organizationSlug]/TabletRejoin";
import TabletWaitlistTicket from "@/app/[locale]/(app)/(dashboard)/waitlist/[organizationSlug]/TabletWaitlistTicket";

import { ORDER_MODE } from "@/constants/orderMode";
import { PARTY_SIZE_MAX } from "@/constants/partySize";
import { TABLET_PATH, TABLET_WAITLIST_PATH } from "@/constants/tablet";

import {
  ConfirmationNumber,
  HowToReg,
  LocalMall,
  Restaurant,
  type SvgIconComponent,
} from "@mui/icons-material";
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
import type {
  CalledWaitlistTicket,
  NoShowWaitlistTicket,
  WaitlistStatusResponse,
  WaitlistTicketResponse,
} from "@/types/waitlist";

import { fetcher } from "@/utils/fetcher";
import { getWaitlistUnavailable } from "@/utils/waitlist";

const WAITLIST_POLL_INTERVAL_MS = 15_000;

const StyledGrid = styled(Grid)({
  width: "100%",
});

const WaitlistStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  maxWidth: theme.breakpoints.values.sm,
  width: "100%",
}));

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

interface ModeCardProps {
  description?: string;
  disabled?: boolean;
  icon: SvgIconComponent;
  label: string;
  loading?: boolean;
  onClick: () => void;
}

const ModeCard = ({
  description,
  disabled = false,
  icon: Icon,
  label,
  loading = false,
  onClick,
}: ModeCardProps) => (
  <Card variant="outlined">
    <CardActionArea disabled={disabled || loading} onClick={onClick}>
      <ModeCardContent>
        <Icon color={disabled ? "disabled" : "primary"} />
        <Typography color={disabled ? "textDisabled" : undefined} variant="h4">
          {label}
        </Typography>
        {description && (
          <Typography align="center" color="textSecondary">
            {description}
          </Typography>
        )}
      </ModeCardContent>
    </CardActionArea>
  </Card>
);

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
  const [isRejoining, setIsRejoining] = useState(false);
  const [isSelectingTable, setIsSelectingTable] = useState(false);
  const [rejoinedTicket, setRejoinedTicket] =
    useState<WaitlistTicketResponse | null>(null);
  const [tableNumber, setTableNumber] = useState<number | null>(null);

  const router = useRouter();

  const tOrder = useTranslations("order");
  const tTablet = useTranslations("tablet");
  const tWaitlist = useTranslations("waitlist");

  const { tableNumbers } = tablet;
  const hasTables = tableNumbers.length > 0;

  const waitlistUrl = `/api/organizations/${tablet.organizationSlug}/waitlist`;

  const { data: waitlistStatus } = useSWR<WaitlistStatusResponse>(waitlistUrl, {
    refreshInterval: WAITLIST_POLL_INTERVAL_MS,
  });
  const waitlistUnavailable =
    waitlistStatus && getWaitlistUnavailable(waitlistStatus);

  const { data: noShowTickets } = useSWR<NoShowWaitlistTicket[]>(
    `${waitlistUrl}/tickets/no-show`,
    { refreshInterval: WAITLIST_POLL_INTERVAL_MS },
  );
  const hasNoShowTickets = !!noShowTickets?.length;

  const openMenu = (mode: string, query = "") =>
    router.push(
      `${TABLET_PATH}/order/${mode}/${tablet.organizationSlug}${query}`,
    );

  const handleDineIn = async () => {
    setIsLoading(true);
    // 讀不到候位號碼時照常點餐，入座由店員在後台處理
    setCalledTickets(
      await fetcher<CalledWaitlistTicket[]>(
        `${waitlistUrl}/tickets/called`,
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

  if (rejoinedTicket)
    return (
      <CenterStack>
        <WaitlistStack>
          <TabletWaitlistTicket hasRejoined ticket={rejoinedTicket} />
        </WaitlistStack>
      </CenterStack>
    );

  if (isRejoining && hasNoShowTickets)
    return (
      <CenterStack>
        <WaitlistStack>
          <TabletRejoin
            defaultOpen
            onRejoined={setRejoinedTicket}
            organizationSlug={tablet.organizationSlug}
          />
        </WaitlistStack>
        <Button onClick={() => setIsRejoining(false)} size="large">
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
          <ModeCard
            disabled={!hasTables}
            icon={Restaurant}
            label={tOrder("mode.dineIn.label")}
            loading={isLoading}
            onClick={handleDineIn}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ModeCard
            icon={LocalMall}
            label={tOrder("mode.counter.label")}
            onClick={() => openMenu(ORDER_MODE.Counter)}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: hasNoShowTickets ? 6 : 12 }}>
          <ModeCard
            description={
              waitlistUnavailable
                ? tWaitlist(`unavailable.${waitlistUnavailable}`)
                : tTablet("home.waitlist.description")
            }
            disabled={!!waitlistUnavailable}
            icon={ConfirmationNumber}
            label={tTablet("home.waitlist.label")}
            onClick={() =>
              router.push(`${TABLET_WAITLIST_PATH}/${tablet.organizationSlug}`)
            }
          />
        </Grid>
        {hasNoShowTickets && (
          <Grid size={{ xs: 12, sm: 6 }}>
            <ModeCard
              description={tTablet("home.rejoin")}
              icon={HowToReg}
              label={tTablet("rejoin.label")}
              onClick={() => setIsRejoining(true)}
            />
          </Grid>
        )}
      </StyledGrid>
    </CenterStack>
  );
};

export default TabletOrderHome;
