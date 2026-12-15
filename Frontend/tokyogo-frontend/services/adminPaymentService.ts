import { PAYMENT_API_BASE_URL } from "./config";
import { adminFetch, parseApiError } from "./adminAuth";
import type { PaymentMethod, PaymentStatus } from "./paymentService";
import type { TransactionPagingResponse } from "./transactionService";

export interface AdminPaymentItem {
  paymentId: string;
  transactionId: string;
  orderId: string;
  amount: number;
  status: PaymentStatus;
  method: PaymentMethod | null;
  channelLabel: string | null;
  proofImageUrl?: string | null;
  proofUploadedAt?: string | null;
  payerName: string | null;
  payerNote: string | null;
  submittedAt: string | null;
  expiresAt: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  rejectionReason: string | null;
}

export interface AdminPaymentListParams {
  currentPage?: number;
  pageSize?: number;
  status?: string;
  keyword?: string;
}

export interface PaymentInboxCount {
  waitingConfirmation: number;
  waitingPayment: number;
}

async function call<T>(path: string, init: RequestInit, fallback: string): Promise<T> {
  const response = await adminFetch(`${PAYMENT_API_BASE_URL}${path}`, init);
  if (!response.ok) throw new Error(await parseApiError(response, fallback));
  const json = await response.json();
  return json.data as T;
}

export async function getAdminPaymentInbox(
  params: AdminPaymentListParams = {},
  signal?: AbortSignal,
): Promise<TransactionPagingResponse<AdminPaymentItem>> {
  const query = new URLSearchParams();
  if (params.currentPage) query.set("currentPage", String(params.currentPage));
  if (params.pageSize) query.set("pageSize", String(params.pageSize));
  if (params.status && params.status !== "ALL") query.set("status", params.status);
  // "ALL" has to be sent explicitly: an empty status means "the inbox" server-side.
  if (params.status === "ALL") query.set("status", "ALL");
  if (params.keyword) query.set("keyword", params.keyword);

  return call(
    `/tokyo/gropup/ad-min/payment/inbox?${query.toString()}`,
    { method: "GET", signal },
    "Failed to fetch payments",
  );
}

export async function getAdminPaymentInboxCount(): Promise<PaymentInboxCount> {
  return call("/tokyo/gropup/ad-min/payment/inbox/count", { method: "GET" }, "Failed to fetch inbox count");
}

export async function getAdminPaymentDetail(paymentId: string): Promise<AdminPaymentItem> {
  return call(
    `/tokyo/gropup/ad-min/payment/${encodeURIComponent(paymentId)}`,
    { method: "GET" },
    "Failed to fetch payment detail",
  );
}

export async function getAdminPaymentByTransaction(
  transactionId: string,
  signal?: AbortSignal,
): Promise<AdminPaymentItem | null> {
  const response = await adminFetch(
    `${PAYMENT_API_BASE_URL}/tokyo/gropup/ad-min/payment/transaction/${encodeURIComponent(transactionId)}`,
    { signal },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(await parseApiError(response, "Failed to fetch payment for this order"));
  const json = await response.json();
  return json.data;
}

export async function getAdminPaymentProof(paymentId: string, signal: AbortSignal): Promise<Blob> {
  const response = await adminFetch(
    `${PAYMENT_API_BASE_URL}/tokyo/gropup/ad-min/payment/${encodeURIComponent(paymentId)}/proof`,
    { signal, cache: "no-store" },
  );
  if (!response.ok) throw new Error(await parseApiError(response, "Could not load payment proof"));
  const photo = await response.blob();
  if (!["image/png", "image/jpeg", "image/webp"].includes(photo.type)) {
    throw new Error("This payment proof could not be opened as an image.");
  }
  return photo;
}

export async function approvePayment(paymentId: string): Promise<AdminPaymentItem> {
  return call(
    `/tokyo/gropup/ad-min/payment/${encodeURIComponent(paymentId)}/approve`,
    { method: "POST" },
    "Failed to approve payment",
  );
}

export async function rejectPayment(paymentId: string, reason?: string): Promise<AdminPaymentItem> {
  return call(
    `/tokyo/gropup/ad-min/payment/${encodeURIComponent(paymentId)}/reject`,
    { method: "POST", body: JSON.stringify({ reason: reason ?? "" }) },
    "Failed to reject payment",
  );
}
