import type { ChipProps } from "@mui/material";

import type { ReservationStatus } from "@/types/reservations";

export const MAX_UPCOMING_RESERVATIONS = 2;

export const RESERVATION_NOTE_MAX_LENGTH = 200;

export const RESERVATION_STATUS_COLORS: Record<
  ReservationStatus,
  ChipProps["color"]
> = {
  booked: "success",
  cancelled: "default",
  noShow: "error",
  seated: "primary",
};
