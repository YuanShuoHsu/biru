import type { components } from "@/types/api";

export type CreateReservationDto =
  components["schemas"]["CreateReservationDto"];
export type MyReservationsResponse =
  components["schemas"]["MyReservationsResponseDto"];
export type ReservationAvailabilityResponse =
  components["schemas"]["ReservationAvailabilityResponseDto"];
export type ReservationDatesResponse =
  components["schemas"]["ReservationDatesResponseDto"];
export type ReservationResponse =
  components["schemas"]["ReservationResponseDto"];
export type ReservationStatus = ReservationResponse["status"];
export type ReservationTableStatusResponse =
  components["schemas"]["ReservationTableStatusResponseDto"];
export type UpdateReservationDto =
  components["schemas"]["UpdateReservationDto"];
