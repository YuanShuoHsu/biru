"use client";

import { useTranslations } from "next-intl";

import {
  voucherReminderColors,
  type VoucherReminder,
} from "@/constants/voucherReminders";

import { Chip } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledChip = styled(Chip, {
  shouldForwardProp: (prop) => prop !== "reminder",
})<{ reminder: VoucherReminder }>(({ reminder, theme }) =>
  voucherReminderColors(theme, reminder),
);

interface VoucherReminderChipProps {
  reminder: VoucherReminder;
}

const VoucherReminderChip = ({ reminder }: VoucherReminderChipProps) => {
  const tAuth = useTranslations("auth");

  return (
    <StyledChip
      label={tAuth(`vouchers.${reminder}`)}
      reminder={reminder}
      size="small"
    />
  );
};

export default VoucherReminderChip;
