import type { components } from "@/types/api";

export type CreateOrderDto = components["schemas"]["CreateOrderDto"];
export type CreateOrderPayment = CreateOrderDto["payment"];
export type PaymentAvailability =
  components["schemas"]["PaymentAvailabilityResponseDto"];
export type OrderResponse = components["schemas"]["OrderResponseDto"];
export type CreateOrderResponse =
  components["schemas"]["CreateOrderResponseDto"];
export type ExpectedPointsDto = components["schemas"]["ExpectedPointsDto"];
export type ExpectedPointsResponse =
  components["schemas"]["ExpectedPointsResponseDto"];
export type OrderQuoteDto = components["schemas"]["OrderQuoteDto"];
export type OrderQuoteResponse = components["schemas"]["OrderQuoteResponseDto"];
export type OrderReceiptResponse =
  components["schemas"]["OrderReceiptResponseDto"];
export type ReturnedPayment = components["schemas"]["ReturnedPaymentDto"];
export type OrderReviewResponse =
  components["schemas"]["OrderReviewResponseDto"];
export type UpsertOrderReviewDto =
  components["schemas"]["UpsertOrderReviewDto"];
export type OrderPaymentMethod = OrderResponse["paymentMethod"];
export type OrderStatus = OrderResponse["orderStatus"];
export type UserOrderListResponse =
  components["schemas"]["UserOrderListResponseDto"];
export type UserOrderResponse = components["schemas"]["UserOrderResponseDto"];
export type OrderItemResponse = components["schemas"]["OrderItemResponseDto"];
export type OrderInvoiceResponse = components["schemas"]["OrderInvoiceDto"];
export type InvoiceStatus = components["schemas"]["InvoiceStatus"];
export type OrderBoardItem = components["schemas"]["OrderBoardItemDto"];
export type PrepEstimate = components["schemas"]["PrepEstimateResponseDto"];
export type TrialAccessResponse =
  components["schemas"]["TrialAccessResponseDto"];
export type PurchasedToday = components["schemas"]["PurchasedTodayDto"];
export type ModifierPurchasedToday =
  components["schemas"]["ModifierPurchasedTodayDto"];
export type OrderQrSessionResponse =
  components["schemas"]["OrderQrSessionResponseDto"];
export type FrequentItem = components["schemas"]["FrequentItemDto"];
