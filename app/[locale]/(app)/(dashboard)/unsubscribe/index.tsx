"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type SyntheticEvent, useState } from "react";

import AuthContainer from "@/app/[locale]/(app)/(dashboard)/auth/AuthContainer";

import FormCard, {
  StyledCardActions,
  StyledCardContent,
  StyledCardHeader,
} from "@/components/FormCard";

import { Button, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

interface UnsubscribeProps {
  token: string;
}

const Unsubscribe = ({ token }: UnsubscribeProps) => {
  const [status, setStatus] = useState<"confirm" | "done" | "submitting">(
    "confirm",
  );

  const tUnsubscribe = useTranslations("unsubscribe");

  const isDone = status === "done";
  const step = isDone ? "done" : "confirm";

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();

    setStatus("submitting");

    try {
      await fetcher(
        `/api/email-subscriptions/unsubscribe?${new URLSearchParams({ token })}`,
        { method: "POST" },
      );

      setStatus("done");
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setStatus("confirm");
    }
  };

  return (
    <AuthContainer>
      <FormCard onSubmit={handleSubmit}>
        <StyledCardHeader
          title={
            <StyledTypography align="center" variant="h6">
              {tUnsubscribe(`${step}.title`)}
            </StyledTypography>
          }
        />
        <StyledCardContent>
          <Typography align="center" color="textSecondary" variant="body2">
            {tUnsubscribe(`${step}.description`)}
          </Typography>
        </StyledCardContent>
        <StyledCardActions disableSpacing>
          {isDone ? (
            <Button fullWidth href="/" size="large" variant="contained">
              {tUnsubscribe("home")}
            </Button>
          ) : (
            <Button
              fullWidth
              loading={status === "submitting"}
              loadingPosition="end"
              size="large"
              type="submit"
              variant="contained"
            >
              {tUnsubscribe("confirm.action")}
            </Button>
          )}
        </StyledCardActions>
      </FormCard>
    </AuthContainer>
  );
};

export default Unsubscribe;
