"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { TABLET_IDLE_COUNTDOWN_MS, TABLET_PATH } from "@/constants/tablet";

import { usePathname } from "@/i18n/navigation";

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";

import { useTablet } from "@/providers/tablet-provider";

import { restartTablet } from "@/utils/tablet";

const TICK_MS = 1_000;

interface TabletIdleDialogProps {
  idleMs: number;
}

const TabletIdleDialog = ({ idleMs }: TabletIdleDialogProps) => {
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const lastActiveAtRef = useRef<number | null>(null);

  const pathname = usePathname();
  const purpose = useTablet()?.tablet.purpose;
  const isUntouchedAtFirst = pathname === TABLET_PATH || purpose === "waitlist";

  const tTablet = useTranslations("tablet");

  useEffect(() => {
    if (!isUntouchedAtFirst) lastActiveAtRef.current = Date.now();

    const handleActivity = () => {
      lastActiveAtRef.current = Date.now();
    };

    const interval = setInterval(() => {
      if (lastActiveAtRef.current === null) return;

      const remainingMs =
        idleMs +
        TABLET_IDLE_COUNTDOWN_MS -
        (Date.now() - lastActiveAtRef.current);

      setRemainingSeconds(
        remainingMs <= TABLET_IDLE_COUNTDOWN_MS
          ? Math.max(0, Math.ceil(remainingMs / 1000))
          : null,
      );

      // 斷線時重新載入會停在瀏覽器的錯誤頁，等連線恢復再清空
      if (remainingMs > 0 || !navigator.onLine) return;

      clearInterval(interval);
      restartTablet();
    }, TICK_MS);

    window.addEventListener("keydown", handleActivity);
    window.addEventListener("pointerdown", handleActivity);
    window.addEventListener("scroll", handleActivity, { passive: true });

    return () => {
      clearInterval(interval);
      window.removeEventListener("keydown", handleActivity);
      window.removeEventListener("pointerdown", handleActivity);
      window.removeEventListener("scroll", handleActivity);
    };
  }, [idleMs, isUntouchedAtFirst, pathname]);

  const handleContinue = () => {
    lastActiveAtRef.current = Date.now();
    setRemainingSeconds(null);
  };

  return (
    <Dialog
      aria-describedby="tablet-idle-description"
      aria-labelledby="tablet-idle-title"
      fullWidth
      maxWidth="xs"
      onClose={handleContinue}
      open={remainingSeconds !== null}
    >
      <DialogTitle id="tablet-idle-title">{tTablet("idle.title")}</DialogTitle>
      <DialogContent>
        <DialogContentText id="tablet-idle-description">
          {tTablet("idle.description", { seconds: remainingSeconds ?? 0 })}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={restartTablet}>{tTablet("restart")}</Button>
        <Button autoFocus onClick={handleContinue} variant="contained">
          {tTablet("idle.continue")}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default TabletIdleDialog;
