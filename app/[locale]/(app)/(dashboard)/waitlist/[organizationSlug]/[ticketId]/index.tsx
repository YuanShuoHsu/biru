"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import useSWR from "swr";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import { StyledCardContent } from "@/components/FormCard";
import LocationDetails from "@/components/LocationDetails";
import StatTile from "@/components/StatTile";
import WaitlistRejoinGuide from "@/components/WaitlistRejoinGuide";

import { ORDER_MODE } from "@/constants/orderMode";
import { STORE_TIMEZONE } from "@/constants/timezone";
import { WAITLIST_STATUS_COLORS } from "@/constants/waitlist";

import { useSocketConnection } from "@/hooks/useSocketConnection";

import { usePathname, useRouter } from "@/i18n/navigation";

import { useDialogStore } from "@/providers/dialog-store-provider";

import {
  AccessTime,
  Campaign,
  CheckCircleOutlined,
  HelpOutlined,
  Home,
  HourglassTop,
  MenuBook,
  People,
  Replay,
  Share,
} from "@mui/icons-material";
import {
  Button,
  Card,
  Chip,
  DialogContentText,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrganizationResponse } from "@/types/organizations";
import type {
  WaitlistTicketDetailResponse,
  WaitlistTicketStatus,
} from "@/types/waitlist";

import { alertUser, enableAlertSound } from "@/utils/alerts";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getSiteMeta } from "@/utils/siteMeta";
import { holdWaitlistTicket } from "@/utils/waitlistTickets";

const POLL_INTERVAL_MS = 15_000;

const STEPS = ["taken", "called", "seated"] as const;

const ACTIVE_STEPS: Record<WaitlistTicketStatus, number> = {
  called: 2,
  cancelled: 1,
  expired: 1,
  noShow: 2,
  seated: 3,
  waiting: 1,
};

const StyledStack = styled(Stack)(({ theme }) => ({
  alignSelf: "center",
  gap: theme.spacing(2),
  maxWidth: theme.breakpoints.values.sm,
  width: "100%",
}));

const StyledCard = styled(Card, {
  shouldForwardProp: (prop) => prop !== "called",
})<{ called: boolean }>(({ called, theme }) => ({
  ...(called && {
    backgroundColor: `rgba(${theme.vars.palette.success.mainChannel} / 0.08)`,
    borderColor: theme.vars.palette.success.main,
    borderWidth: 2,
  }),
}));

const CenterStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
  textAlign: "center",
}));

const PartySizeStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  color: theme.vars.palette.text.secondary,
  gap: theme.spacing(0.5),
}));

const TilesStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

interface WaitlistTicketProps {
  organization: OrganizationResponse;
  ticket: WaitlistTicketDetailResponse;
}

const WaitlistTicket = ({
  organization,
  ticket: initialTicket,
}: WaitlistTicketProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const [isConfirming, setIsConfirming] = useState(false);

  const { enqueueSnackbar } = useSnackbar();

  const pathname = usePathname();

  const router = useRouter();

  const searchParams = useSearchParams();
  const action = searchParams.get("action");

  const format = useFormatter();
  const tWaitlist = useTranslations("waitlist");

  const ticketUrl = `/api/organizations/${organization.slug}/waitlist/tickets/${initialTicket.id}`;

  const { isConnected } = useSocketConnection(menuSocket);

  const { data: ticket = initialTicket, mutate } =
    useSWR<WaitlistTicketDetailResponse>(ticketUrl, {
      fallbackData: initialTicket,
      revalidateOnMount: false,
      refreshInterval: isConnected ? 0 : POLL_INTERVAL_MS,
    });

  const handledActionRef = useRef(false);
  const previousCalledAtRef = useRef(ticket.calledAt);
  const previousStatusRef = useRef(ticket.status);

  useEffect(() => {
    const handleFirstInteraction = () => {
      enableAlertSound();
    };

    window.addEventListener("click", handleFirstInteraction, { once: true });

    return () => {
      window.removeEventListener("click", handleFirstInteraction);
    };
  }, []);

  useEffect(() => {
    holdWaitlistTicket(initialTicket.id);
  }, [initialTicket.id]);

  useEffect(() => {
    if (!isConnected) return;

    const handleUpdate = () => {
      mutate();
    };

    const stopJoining = joinMenuRoom(
      "joinPublicWaitlist",
      { organizationId: organization.id },
      { onError: handleUpdate, onJoined: handleUpdate },
    );

    menuSocket.on("publicWaitlistUpdated", handleUpdate);

    return () => {
      stopJoining();
      menuSocket.off("publicWaitlistUpdated", handleUpdate);
      menuSocket.emit("leavePublicWaitlist", {
        organizationId: organization.id,
      });
    };
  }, [isConnected, mutate, organization.id]);

  useEffect(() => {
    const previousCalledAt = previousCalledAtRef.current;
    const previousStatus = previousStatusRef.current;
    previousCalledAtRef.current = ticket.calledAt;
    previousStatusRef.current = ticket.status;

    if (
      ticket.status !== "called" ||
      !ticket.calledAt ||
      ticket.calledAt === previousCalledAt ||
      previousStatus === "seated"
    )
      return;

    alertUser({
      body: tWaitlist("ticket.notify.body"),
      tag: `${ticket.id}:${ticket.calledAt}`,
      title: tWaitlist("ticket.notify.title", {
        organizationName: organization.name,
        ticketNumber: ticket.ticketNumber,
      }),
    });
  }, [
    organization.name,
    tWaitlist,
    ticket.calledAt,
    ticket.id,
    ticket.status,
    ticket.ticketNumber,
  ]);

  const isActive = ticket.status === "waiting" || ticket.status === "called";
  const isVoided = ticket.status === "cancelled" || ticket.status === "expired";
  const activeStep =
    isVoided && ticket.calledAt ? 2 : ACTIVE_STEPS[ticket.status];
  const errorStep = ticket.status === "noShow" || isVoided ? activeStep : null;

  const handleConfirm = async () => {
    setIsConfirming(true);

    try {
      await fetcher(`${ticketUrl}/confirm`, { method: "POST" });

      enqueueSnackbar(
        tWaitlist("ticket.confirm.success", {
          ticketNumber: ticket.ticketNumber,
        }),
        {
          variant: "success",
        },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await mutate();
      setIsConfirming(false);
    }
  };

  const handleCancelConfirm = async () => {
    try {
      await fetcher(`${ticketUrl}/cancel`, { method: "POST" });

      enqueueSnackbar(
        tWaitlist("ticket.cancel.success", {
          ticketNumber: ticket.ticketNumber,
        }),
        {
          variant: "success",
        },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await mutate();
    }
  };

  const handleShare = async () => {
    const url = `${getSiteMeta().siteUrl}/waitlist/${organization.slug}/${ticket.id}`;

    // https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share
    try {
      if (navigator.share)
        return await navigator.share({ title: tWaitlist("ticket.label"), url });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }

    try {
      await navigator.clipboard.writeText(url);

      enqueueSnackbar(tWaitlist("ticket.share.copied"), { variant: "success" });
    } catch {
      enqueueSnackbar(tWaitlist("ticket.share.copyFailed"), {
        variant: "error",
      });
    }
  };

  const handleCancelDialog = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tWaitlist.rich("ticket.cancel.contentText", {
            bold: (chunks) => <strong>{chunks}</strong>,
            ticketNumber: ticket.ticketNumber,
          })}
        </DialogContentText>
      ),
      onConfirm: handleCancelConfirm,
      open: true,
      title: tWaitlist("ticket.cancel.label"),
    });

  const handleNotificationAction = useEffectEvent(
    (notificationAction: string) => {
      const newParams = new URLSearchParams(searchParams);
      newParams.delete("action");
      const search = newParams.toString();
      router.replace(`${pathname}${search ? `?${search}` : ""}`);

      if (notificationAction === "confirm") handleConfirm();
      if (notificationAction === "cancel" && isActive) handleCancelDialog();
    },
  );

  useEffect(() => {
    if (!action || handledActionRef.current) return;
    handledActionRef.current = true;

    handleNotificationAction(action);
  }, [action]);

  return (
    <StyledStack>
      <StyledCard called={ticket.status === "called"} variant="outlined">
        <StyledCardContent>
          <CenterStack>
            <Chip
              color={WAITLIST_STATUS_COLORS[ticket.status]}
              label={tWaitlist(`ticket.status.${ticket.status}`)}
              variant={ticket.status === "called" ? "filled" : "outlined"}
            />
            <Typography color="textSecondary" variant="caption">
              {tWaitlist("ticket.number")}
            </Typography>
            <BoldTypography
              color={ticket.status === "called" ? "success" : "primary"}
              variant="h2"
            >
              {ticket.ticketNumber}
            </BoldTypography>
            <PartySizeStack direction="row">
              <People fontSize="small" />
              <Typography variant="body1">
                {tWaitlist("ticket.partySize", { count: ticket.partySize })}
              </Typography>
            </PartySizeStack>
          </CenterStack>
          <Stepper activeStep={activeStep} alternativeLabel>
            {STEPS.map((step, index) => (
              <Step key={step}>
                <StepLabel
                  error={index === errorStep}
                  optional={
                    index === errorStep && (
                      <Typography color="error" variant="caption">
                        {tWaitlist(`ticket.status.${ticket.status}`)}
                      </Typography>
                    )
                  }
                >
                  {tWaitlist(`ticket.steps.${step}`)}
                </StepLabel>
              </Step>
            ))}
          </Stepper>
          {ticket.status === "waiting" && ticket.confirmedAt && (
            <CenterStack>
              <Chip
                color="success"
                icon={<CheckCircleOutlined />}
                label={tWaitlist("ticket.stats.replied")}
                variant="outlined"
              />
            </CenterStack>
          )}
          {ticket.status === "waiting" && (
            <TilesStack direction="row">
              <StatTile
                color="primary"
                icon={HourglassTop}
                label={tWaitlist("ticket.stats.ahead")}
                value={tWaitlist("ticket.stats.aheadValue", {
                  count: ticket.aheadCount,
                })}
              />
              {ticket.estimatedWaitMinutes !== null && (
                <StatTile
                  icon={AccessTime}
                  label={tWaitlist("groups.estimate")}
                  value={tWaitlist("groups.estimateValue", {
                    minutes: ticket.estimatedWaitMinutes,
                  })}
                />
              )}
              <StatTile
                icon={Campaign}
                label={tWaitlist("ticket.stats.current")}
                value={ticket.currentTicketNumber || "—"}
              />
            </TilesStack>
          )}
          {ticket.rejoinUntil && (
            <TilesStack direction="row">
              <StatTile
                icon={AccessTime}
                label={tWaitlist("ticket.stats.deadline")}
                value={format.dateTime(new Date(ticket.rejoinUntil), "time", {
                  timeZone: STORE_TIMEZONE,
                })}
              />
            </TilesStack>
          )}
          {ticket.status === "called" && ticket.holdUntil && (
            <TilesStack direction="row">
              <StatTile
                icon={AccessTime}
                label={tWaitlist("ticket.stats.deadline")}
                value={format.dateTime(new Date(ticket.holdUntil), "time", {
                  timeZone: STORE_TIMEZONE,
                })}
              />
              <StatTile
                icon={ticket.confirmedAt ? CheckCircleOutlined : HelpOutlined}
                label={tWaitlist("ticket.stats.reply")}
                value={tWaitlist(
                  ticket.confirmedAt
                    ? "ticket.stats.replied"
                    : "ticket.stats.notReplied",
                )}
              />
            </TilesStack>
          )}
          {ticket.rejoinUntil ? (
            <WaitlistRejoinGuide
              description={tWaitlist("rejoin.keepOnTicket")}
            />
          ) : (
            <Typography align="center" color="textSecondary" variant="body2">
              {tWaitlist(
                ticket.status === "called"
                  ? "ticket.notify.body"
                  : `ticket.message.${ticket.status}`,
              )}
            </Typography>
          )}
          {isActive ? (
            <>
              {!ticket.confirmedAt && (
                <Button
                  color="success"
                  loading={isConfirming}
                  onClick={handleConfirm}
                  size="large"
                  startIcon={<CheckCircleOutlined />}
                  variant="contained"
                >
                  {tWaitlist("ticket.confirm.label")}
                </Button>
              )}
              <Button
                href={`/order/${ORDER_MODE.Pickup}/${organization.slug}`}
                startIcon={<MenuBook />}
                variant="outlined"
              >
                {tWaitlist("ticket.menu")}
              </Button>
              <Button href="/" startIcon={<Home />} variant="outlined">
                {tWaitlist("ticket.done")}
              </Button>
              <Button
                color="error"
                onClick={handleCancelDialog}
                variant="outlined"
              >
                {tWaitlist("ticket.cancel.label")}
              </Button>
              <Button
                onClick={handleShare}
                startIcon={<Share />}
                variant="text"
              >
                {tWaitlist("ticket.share.label")}
              </Button>
            </>
          ) : (
            (isVoided ||
              (ticket.status === "noShow" && !ticket.rejoinUntil)) && (
              <Button
                onClick={() => router.push(`/waitlist/${organization.slug}`)}
                startIcon={<Replay />}
                variant="outlined"
              >
                {tWaitlist("ticket.again")}
              </Button>
            )
          )}
        </StyledCardContent>
      </StyledCard>
      <Card variant="outlined">
        <StyledCardContent>
          <BoldTypography color="textSecondary" variant="subtitle2">
            {tWaitlist("ticket.store")}
          </BoldTypography>
          <LocationDetails organization={organization} showMap={false} />
        </StyledCardContent>
      </Card>
    </StyledStack>
  );
};

export default WaitlistTicket;
