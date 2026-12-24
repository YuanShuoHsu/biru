"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { type VerifyEmailForm, useVerifyEmailFormSchema } from "./definitions";

import StatusFormCard, {
  type StatusFormCardConfig,
} from "@/components/StatusFormCard";

import { query } from "@/constants/query";

import { zodResolver } from "@hookform/resolvers/zod";

import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { authClient } from "@/lib/auth-client";

import {
  MarkEmailRead,
  MarkEmailUnread,
  ReportGmailerrorred,
} from "@mui/icons-material";
import { Button, Divider, Link, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useAuthStore } from "@/providers/auth-store-provider";
import { useCountdownStore } from "@/providers/countdown-store-provider";

import { getEmailCountdownKey } from "@/stores/countdown-store";

import { getHref } from "@/utils/href";

const StyledStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const VERIFY_STATUS = {
  CHANGE_CONFIRMED: "changeConfirmed",
  CHANGE_FAILED: "changeFailed",
  DEFAULT: "default",
  FAILED: "failed",
  VERIFIED: "verified",
  VERIFIED_SIGNED_OUT: "verifiedSignedOut",
  VERIFYING: "verifying",
} as const;

type VerifyStatus = (typeof VERIFY_STATUS)[keyof typeof VERIFY_STATUS];

interface AuthVerifyEmailProps {
  email: string;
  isEmailChange: boolean;
  locale: Locale;
  redirectTo?: string;
  token: string;
}

const AuthVerifyEmail = ({
  email,
  isEmailChange,
  locale,
  redirectTo,
  token,
}: AuthVerifyEmailProps) => {
  const [verifyState, setVerifyState] = useState<{
    errorMessage: string;
    status: VerifyStatus;
  }>({
    errorMessage: "",
    status: token ? VERIFY_STATUS.VERIFYING : VERIFY_STATUS.DEFAULT,
  });

  const { setSession } = useAuthStore((state) => state);

  const { items, startCountdown } = useCountdownStore((state) => state);
  const redirectCountdown = items["verify-email-redirect"];

  const router = useRouter();

  useEffect(() => {
    if (!token) return;

    const verifyToken = async () => {
      await authClient.verifyEmail(
        { query: { token } },
        {
          onError: ({ error: { code, message } }) => {
            const isUsedOrExpired =
              code === "INVALID_TOKEN" || code === "TOKEN_EXPIRED";

            setVerifyState({
              errorMessage: message,
              status:
                isEmailChange && isUsedOrExpired
                  ? VERIFY_STATUS.CHANGE_FAILED
                  : VERIFY_STATUS.FAILED,
            });
          },
          onSuccess: async (context) => {
            // better-auth 的更換信箱第一步只回 status，其餘情況都帶 user（可能是 null）
            if (context.data.user === undefined) {
              setVerifyState({
                errorMessage: "",
                status: VERIFY_STATUS.CHANGE_CONFIRMED,
              });

              return;
            }

            const { data, error } = await authClient.getSession();
            if (!error) setSession(data);

            // 連結已經用過，或在沒登入的裝置完成更換信箱時，better-auth 不會建立 session
            if (!error && !data) {
              setVerifyState({
                errorMessage: "",
                status: VERIFY_STATUS.VERIFIED_SIGNED_OUT,
              });

              return;
            }

            setVerifyState({
              errorMessage: "",
              status: VERIFY_STATUS.VERIFIED,
            });

            startCountdown("verify-email-redirect", 3, () => {
              router.replace(redirectTo || "/");
              if (error) router.refresh();
            });
          },
        },
      );
    };

    verifyToken();
  }, [
    isEmailChange,
    locale,
    redirectTo,
    router,
    setSession,
    startCountdown,
    token,
  ]);

  const countdownKey = getEmailCountdownKey("verify-email", email);
  const countdown = items[countdownKey];
  const isCountingDown = countdown > 0;

  const verifyEmailFormSchema = useVerifyEmailFormSchema();

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
  } = useForm<VerifyEmailForm>({
    defaultValues: { email },
    resolver: zodResolver(verifyEmailFormSchema),
  });

  const tAuth = useTranslations("auth");

  const verifyEmailActions = tAuth("verifyEmail.actions");
  const verifyingTitle = tAuth("verifyEmail.verifying.title");

  const resendButton = (
    <Button
      disabled={isCountingDown}
      fullWidth
      loading={isSubmitting}
      loadingPosition="end"
      size="large"
      type="submit"
      variant="contained"
    >
      {isCountingDown
        ? tAuth("verifyEmail.countdown", {
            actions: verifyEmailActions,
            seconds: countdown,
          })
        : verifyEmailActions}
    </Button>
  );

  const settingsButton = (
    <Button fullWidth href="/auth/settings" size="large" variant="contained">
      {tAuth("settings.label")}
    </Button>
  );

  const signInHref = getHref("/auth/sign-in", {
    [query.redirectTo]: redirectTo,
  });
  const signUpHref = getHref("/auth/sign-up", {
    [query.redirectTo]: redirectTo,
  });

  const onSubmit = handleSubmit(async () => {
    await authClient.sendVerificationEmail(
      { callbackURL: redirectTo, email },
      {
        onError: ({ error: { code, message } }) => {
          enqueueSnackbar(message, {
            variant: "error",
          });

          if (code === "EMAIL_ALREADY_VERIFIED") router.replace(signInHref);
        },
        onSuccess: () => {
          startCountdown(countdownKey);
        },
      },
    );
  });

  const configs: Record<VerifyStatus, StatusFormCardConfig> = {
    [VERIFY_STATUS.CHANGE_CONFIRMED]: {
      actions: settingsButton,
      color: "primary",
      icon: MarkEmailUnread,
      subtitle: tAuth("verifyEmail.changeConfirmed.subtitle"),
      title: tAuth("verifyEmail.changeConfirmed.title"),
    },
    [VERIFY_STATUS.CHANGE_FAILED]: {
      actions: settingsButton,
      color: "error",
      icon: ReportGmailerrorred,
      subtitle: tAuth("verifyEmail.changeFailed.subtitle"),
      title: tAuth("verifyEmail.failed.title"),
    },
    [VERIFY_STATUS.DEFAULT]: {
      actions: (
        <>
          {resendButton}
          <Divider flexItem />
          <StyledStack>
            <Typography variant="body2">
              {tAuth("verifyEmail.default.wrongEmail")}
            </Typography>
            <Link href={signUpHref} underline="hover" variant="body2">
              {tAuth("signUp.label")}
            </Link>
          </StyledStack>
        </>
      ),
      color: "primary",
      icon: MarkEmailUnread,
      subtitle: tAuth("verifyEmail.default.subtitle"),
      title: tAuth("verifyEmail.default.title"),
    },
    [VERIFY_STATUS.FAILED]: {
      actions: isEmailChange ? settingsButton : resendButton,
      color: "error",
      icon: ReportGmailerrorred,
      subtitle: verifyState.errorMessage,
      title: tAuth("verifyEmail.failed.title"),
    },
    [VERIFY_STATUS.VERIFIED]: {
      actions: (
        <Button fullWidth href={signInHref} size="large" variant="contained">
          {redirectCountdown
            ? tAuth("verifyEmail.verified.actions", {
                seconds: redirectCountdown,
              })
            : tAuth("signIn.label")}
        </Button>
      ),
      color: "primary",
      icon: MarkEmailRead,
      subtitle: tAuth("verifyEmail.verified.subtitle"),
      title: tAuth("verifyEmail.verified.title"),
    },
    [VERIFY_STATUS.VERIFIED_SIGNED_OUT]: {
      actions: (
        <Button fullWidth href={signInHref} size="large" variant="contained">
          {tAuth("signIn.label")}
        </Button>
      ),
      color: "primary",
      icon: MarkEmailRead,
      subtitle: tAuth("verifyEmail.verifiedSignedOut.subtitle"),
      title: tAuth("verifyEmail.verified.title"),
    },
    [VERIFY_STATUS.VERIFYING]: {
      actions: (
        <Button
          fullWidth
          loading
          loadingPosition="end"
          size="large"
          variant="contained"
        >
          {verifyingTitle}
        </Button>
      ),
      color: "primary",
      icon: MarkEmailUnread,
      subtitle: tAuth("verifyEmail.verifying.subtitle"),
      title: verifyingTitle,
    },
  };

  const config = configs[verifyState.status];

  return (
    <StatusFormCard
      config={config}
      email={email}
      emailError={errors.email?.message}
      onSubmit={onSubmit}
    />
  );
};

export default AuthVerifyEmail;
