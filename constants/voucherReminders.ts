import type { Theme } from "@mui/material";
import { orange } from "@mui/material/colors";

export type VoucherReminder = "expiringSoon" | "new";

export const voucherReminderColors = (
  { vars: { palette } }: Theme,
  reminder: VoucherReminder,
) => ({
  backgroundColor:
    reminder === "expiringSoon" ? palette.secondary.main : orange[200],
  color: palette.secondary.contrastText,
});
