"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import RefundConfirmation from "../RefundConfirmation";
import { type RefundFormValues, useRefundFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import ListCheckboxGroup from "@/components/ListCheckboxGroup";

import { zodResolver } from "@hookform/resolvers/zod";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import {
  Alert,
  DialogContentText,
  Divider,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CreateMyPrepaidRefundDto,
  MyPrepaidPurchase,
  MyPrepaidRefund,
  PrepaidRefundPreview,
} from "@/types/prepaidPlans";

import { getErrorMessage } from "@/utils/errors";
import { fetcher, sendRequest } from "@/utils/fetcher";
import { localize } from "@/utils/locale";
import { PREPAID_PURCHASES_KEY } from "@/utils/prepaidTickets";

const TotalStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
  justifyContent: "space-between",
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

export const REFUND_FORM_ID = "prepaid-refund-form";

interface RefundFormProps {
  onSettled: () => void;
  purchase: MyPrepaidPurchase;
}

const RefundForm = ({ onSettled, purchase }: RefundFormProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const { enqueueSnackbar } = useSnackbar();

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const tPrepaid = useTranslations("prepaid");

  const { confirmationNumber, orderId, planName, tickets } = purchase;
  const name = localize(planName, locale);
  const hasSeveralSets = tickets.some(({ setNumber }) => setNumber > 1);

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<RefundFormValues>({
    defaultValues: { setNumbers: [] },
    resolver: zodResolver(useRefundFormSchema(hasSeveralSets)),
  });
  const chosenSets = useWatch({ control, name: "setNumbers" });

  const refundsPath = `${PREPAID_PURCHASES_KEY}/${orderId}/refunds`;
  const getPreviewPath = (setNumbers: string[]) =>
    setNumbers.length
      ? `${refundsPath}/preview?${new URLSearchParams(
          setNumbers.map((setNumber) => ["setNumbers", setNumber]),
        )}`
      : `${refundsPath}/preview`;

  const { data: preview } = useSWR<PrepaidRefundPreview>(
    getPreviewPath(chosenSets),
    fetcher,
    { keepPreviousData: true },
  );
  const chosen = hasSeveralSets && !chosenSets.length ? undefined : preview;
  const usedQuantity = chosen
    ? tickets.filter(
        ({ setNumber, status, type }) =>
          status === "redeemed" &&
          type !== "gift" &&
          (!hasSeveralSets || chosenSets.includes(String(setNumber))),
      ).length
    : 0;

  const onSubmit = handleSubmit(async (values) => {
    setDialog({ confirmLoading: true });

    try {
      const latest = await fetcher<PrepaidRefundPreview>(
        getPreviewPath(values.setNumbers),
      );
      if (latest.manualAmount || !latest.amount) return;

      const setNumbers = values.setNumbers
        .map(Number)
        .toSorted((a, b) => a - b);

      setDialog({
        confirmText: tPrepaid("tickets.refund.confirm", {
          amount: formatMoney(latest.amount, latest.currency),
        }),
        content: (
          <RefundConfirmation
            preview={latest}
            purchase={purchase}
            setNumbers={setNumbers}
          />
        ),
        formId: undefined,
        onConfirm: async () => {
          try {
            const { amount, isPending } = await sendRequest<
              MyPrepaidRefund,
              CreateMyPrepaidRefundDto
            >()(refundsPath, {
              arg: {
                buyerConsented: true,
                ...(setNumbers.length && { setNumbers }),
              },
            });

            enqueueSnackbar(
              isPending || amount === null
                ? tPrepaid("tickets.refund.pending", { name })
                : tPrepaid("tickets.refund.success", {
                    amount: formatMoney(amount, latest.currency),
                    name,
                  }),
              { variant: isPending ? "info" : "success" },
            );
          } finally {
            onSettled();
          }
        },
        title: tPrepaid("tickets.refund.confirmTitle"),
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setDialog({ confirmLoading: false });
    }
  });

  return (
    <FormBox id={REFUND_FORM_ID} onSubmit={onSubmit}>
      {hasSeveralSets ? (
        <>
          <DialogContentText>
            {tPrepaid("tickets.refund.questionSets", { name })}
          </DialogContentText>
          <ListCheckboxGroup
            error={!!errors.setNumbers}
            helperText={errors.setNumbers?.message}
            label={tPrepaid("tickets.refund.sets")}
            onChange={(_, value) =>
              setValue("setNumbers", value, { shouldValidate: isSubmitted })
            }
            options={(preview?.sets ?? []).map(
              ({ amount, quantity, setNumber }) => ({
                disabled: !quantity,
                label: quantity
                  ? tPrepaid("tickets.refund.set", {
                      amount: formatMoney(amount, preview?.currency),
                      count: quantity,
                      number: setNumber,
                    })
                  : tPrepaid("tickets.refund.setUnavailable", {
                      number: setNumber,
                    }),
                value: String(setNumber),
              }),
            )}
            required
            value={chosenSets}
          />
        </>
      ) : (
        <DialogContentText>
          {tPrepaid("tickets.refund.question", { name })}
        </DialogContentText>
      )}
      {!!chosen?.manualAmount && (
        <Alert severity="warning">
          {tPrepaid.rich("tickets.refund.manual", {
            amount: formatMoney(chosen.manualAmount, chosen.currency),
            email: (chunks) => (
              <Link href="mailto:contact@birucoffee.com" underline="hover">
                {chunks}
              </Link>
            ),
            orderNumber: confirmationNumber ?? "",
          })}
        </Alert>
      )}
      {usedQuantity > 0 && (
        <Alert severity="info">
          {tPrepaid("tickets.refund.used", { count: usedQuantity })}
        </Alert>
      )}
      {!!chosen?.voidedGiftQuantity && (
        <Alert severity="info">
          {tPrepaid("tickets.refund.voidedGift", {
            count: chosen.voidedGiftQuantity,
          })}
        </Alert>
      )}
      {!!chosen?.reservedQuantity && (
        <Alert severity="info">
          {tPrepaid("tickets.refund.reserved", {
            count: chosen.reservedQuantity,
          })}
        </Alert>
      )}
      <Divider />
      <TotalStack direction="row">
        <BoldTypography variant="subtitle1">
          {chosen?.quantity
            ? tPrepaid("tickets.refund.amountWithQuantity", {
                count: chosen.quantity,
              })
            : tPrepaid("tickets.refund.amount")}
        </BoldTypography>
        <BoldTypography color="error" variant="h6">
          {formatMoney(chosen?.amount ?? 0, preview?.currency)}
        </BoldTypography>
      </TotalStack>
      <Typography color="textSecondary" variant="body2">
        {tPrepaid("tickets.refund.arrival")}
      </Typography>
    </FormBox>
  );
};

export default RefundForm;
