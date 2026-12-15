"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { AdminAuthRequiredError } from "../../../../../services/adminAuth";
import {
  approvePayment,
  getAdminPaymentByTransaction,
  getAdminPaymentProof,
  rejectPayment,
  type AdminPaymentItem,
} from "../../../../../services/adminPaymentService";
import { getAdminTransactionDetail } from "../../../../../services/adminTransactionService";
import type { TransactionDetailData } from "../../../../../services/transactionService";
import {
  LoadingState,
  SectionCard,
  StatusBadge,
  dangerButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "../../../components/ui";
import { formatDateTime, formatRupiah } from "../../../lib/format";

const PAYMENTS_HREF = "/admin/payments";

const DELIVERY_LABELS = {
  PICKUP: "Store pickup",
  LOCAL_DELIVERY: "Local delivery",
  OUTSIDE_DELIVERY: "Outside delivery area",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className={labelClass}>{label}</dt>
      <dd className="break-words text-sm font-bold text-[var(--admin-heading)]">{children}</dd>
    </div>
  );
}

function PaymentProof({ payment }: { payment: AdminPaymentItem }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;

    async function loadProof() {
      try {
        const photo = await getAdminPaymentProof(payment.paymentId, controller.signal);
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(photo);
        setImageUrl(url);
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof AdminAuthRequiredError) {
          router.replace("/admin/login");
          return;
        }
        setError(cause instanceof Error ? cause.message : "Could not load payment proof.");
      }
    }

    loadProof();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [payment.paymentId, attempt, router]);

  if (error) {
    return (
      <div className="rounded-xl border border-[var(--admin-border)] p-4">
        <p role="alert" className="text-sm text-[var(--admin-danger)]">{error}</p>
        <button
          type="button"
          className="mt-2 min-h-11 text-sm font-bold text-[var(--admin-primary)] underline"
          onClick={() => { setError(null); setImageUrl(null); setAttempt((value) => value + 1); }}
        >
          Retry photo
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-2)]">
      {imageUrl ? (
        <a href={imageUrl} target="_blank" rel="noopener noreferrer" className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--admin-primary)]">
          <div className="relative h-80 sm:h-[28rem]">
            <Image
              src={imageUrl}
              alt="Payment proof uploaded by the customer"
              fill
              unoptimized
              sizes="(min-width: 768px) 672px, 100vw"
              className="object-contain p-3"
              onError={() => setError("This payment proof could not be displayed.")}
            />
          </div>
          <span className="flex min-h-11 items-center justify-center border-t border-[var(--admin-border)] px-3 text-sm font-bold text-[var(--admin-primary)] hover:underline">
            Open full-size photo (new tab)
          </span>
        </a>
      ) : <div role="status"><LoadingState label="Loading payment photo…" /></div>}
    </div>
  );
}

export default function AdminTransactionDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <TransactionReview key={id} transactionId={id} />;
}

function TransactionReview({ transactionId }: { transactionId: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [order, setOrder] = useState<TransactionDetailData | null>(null);
  const [payment, setPayment] = useState<AdminPaymentItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [request, setRequest] = useState(0);
  const [decision, setDecision] = useState<"approve" | "reject" | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [acting, setActing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      const [orderResult, paymentResult] = await Promise.allSettled([
        getAdminTransactionDetail(transactionId, signal),
        getAdminPaymentByTransaction(transactionId, signal),
      ]);
      if (signal.aborted) return;

      if ([orderResult, paymentResult].some((result) =>
        result.status === "rejected" && result.reason instanceof AdminAuthRequiredError
      )) {
        router.replace("/admin/login");
        return;
      }

      if (orderResult.status === "fulfilled") {
        setOrder(orderResult.value);
        setLoadError(null);
      } else {
        setOrder(null);
        setLoadError(orderResult.reason instanceof Error ? orderResult.reason.message : "Could not load this order.");
      }

      if (paymentResult.status === "fulfilled") {
        setPayment(paymentResult.value);
        setPaymentError(null);
      } else {
        setPayment(null);
        setPaymentError(paymentResult.reason instanceof Error ? paymentResult.reason.message : "Could not load payment details.");
      }
      setLoading(false);
    }

    load();
    return () => controller.abort();
  }, [transactionId, request, router]);

  useEffect(() => {
    if (decision) dialog.current?.showModal();
    else dialog.current?.close();
  }, [decision]);

  function refresh() {
    setLoading(true);
    setRequest((value) => value + 1);
  }

  async function submitDecision() {
    if (!order || !payment || payment.status !== "WAITING_CONFIRMATION" || !decision || acting) return;
    setActing(true);
    try {
      if (decision === "approve") {
        await approvePayment(payment.paymentId);
      } else {
        await rejectPayment(payment.paymentId, rejectReason.trim() || undefined);
      }
    } catch (cause) {
      setActing(false);
      if (cause instanceof AdminAuthRequiredError) {
        router.replace("/admin/login");
        return;
      }
      toast.error(cause instanceof Error ? cause.message : "Could not save the decision.");
      setDecision(null);
      refresh();
      return;
    }

    toast.success(
      decision === "approve"
        ? `Payment for ${order.orderId} accepted`
        : `Payment for ${order.orderId} rejected`,
    );
    router.push(PAYMENTS_HREF);
  }

  if (loading) return <div role="status"><LoadingState label="Loading transaction…" /></div>;

  if (!order) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <p role="alert" className="text-sm font-semibold text-[var(--admin-heading)]">{loadError || "Could not load this order."}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href={PAYMENTS_HREF} className={secondaryButtonClass}>Back to payments</Link>
          <button type="button" onClick={refresh} className={primaryButtonClass}>Retry</button>
        </div>
      </div>
    );
  }

  const canDecide = payment?.status === "WAITING_CONFIRMATION";
  const currentStatus = payment?.status ?? order.status;
  const address = order.address;
  const isPickup = order.deliveryMethod === "PICKUP";
  const cityLine = [address?.city, address?.province, address?.postalCode].filter(Boolean).join(", ");
  const customerName = address?.recipientName ?? payment?.payerName ?? "Not recorded";
  const paymentMethodLabel = payment?.channelLabel
    ?? payment?.method?.replaceAll("_", " ")
    ?? "Awaiting selection";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Link href={PAYMENTS_HREF} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[var(--admin-primary)] hover:underline">
            <span aria-hidden="true">←</span> Payment inbox
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="break-all font-headline text-2xl font-extrabold tracking-tight text-[var(--admin-heading)]">{order.orderId}</h2>
            <StatusBadge status={currentStatus} />
          </div>
        </div>
        <button type="button" onClick={refresh} className={secondaryButtonClass}>Refresh</button>
      </div>

      {paymentError && <p role="alert" className="text-sm text-[var(--admin-danger)]">{paymentError}</p>}

      <SectionCard title="Total & time">
        <div className="rounded-2xl border border-dashed border-[var(--admin-border)] bg-[var(--admin-surface-2)] px-6 py-5">
          <p className={labelClass}>Grand total</p>
          <p className="font-headline text-4xl font-extrabold tracking-[-0.04em] tabular-nums text-[var(--admin-primary)]">
            {formatRupiah(order.grandTotal)}
          </p>
        </div>
        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Created">{payment ? formatDateTime(payment.createdAt) : "Not recorded"}</Field>
          <Field label="Payment submitted">{payment?.submittedAt ? formatDateTime(payment.submittedAt) : "Not submitted yet"}</Field>
          {payment?.status === "WAITING_PAYMENT" && (
            <Field label="Payment deadline">{formatDateTime(payment.expiresAt)}</Field>
          )}
          {payment?.reviewedAt && (
            <Field label="Reviewed">
              {formatDateTime(payment.reviewedAt)}{payment.reviewedBy ? ` by ${payment.reviewedBy}` : ""}
            </Field>
          )}
        </dl>
      </SectionCard>

      <SectionCard title="Customer">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Name">{customerName}</Field>
          <Field label="Phone">{address?.recipientPhone || "Not recorded"}</Field>
          {payment?.payerName && payment.payerName !== address?.recipientName && (
            <Field label="Sent from account">{payment.payerName}</Field>
          )}
        </dl>
      </SectionCard>

      <SectionCard title="Payment method">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Method">{paymentMethodLabel}</Field>
          {payment?.payerNote && <Field label="Customer note">{payment.payerNote}</Field>}
          {payment?.rejectionReason && (
            <div className="min-w-0 sm:col-span-2">
              <dt className={labelClass}>Rejection reason</dt>
              <dd className="break-words text-sm font-bold text-[var(--admin-danger)]">{payment.rejectionReason}</dd>
            </div>
          )}
        </dl>
      </SectionCard>

      <SectionCard title="Delivery">
        <p className="text-sm font-bold text-[var(--admin-heading)]">
          {order.deliveryMethod ? DELIVERY_LABELS[order.deliveryMethod] : "Not set"}
        </p>
        {isPickup ? (
          <p className="mt-2 text-sm text-[var(--admin-muted)]">The customer collects this order at the store.</p>
        ) : address ? (
          <div className="mt-3 space-y-1 break-words text-sm text-[var(--admin-text)]">
            {address.addressLine && <p>{address.addressLine}</p>}
            {cityLine && <p>{cityLine}</p>}
            {address.addressLabel && <p className="text-[var(--admin-muted)]">Label · {address.addressLabel}</p>}
            {address.deliveryNotes && <p className="text-[var(--admin-muted)]">Notes · {address.deliveryNotes}</p>}
          </div>
        ) : (
          <p className="mt-2 text-sm text-[var(--admin-muted)]">No address recorded.</p>
        )}
      </SectionCard>

      <SectionCard title="Payment photo" subtitle="Compare the transfer amount and name with the total above.">
        {payment?.proofImageUrl ? (
          <>
            <PaymentProof key={`${payment.paymentId}-${payment.proofUploadedAt}`} payment={payment} />
            {payment.proofUploadedAt && (
              <p className="mt-2 text-xs text-[var(--admin-muted)]">Uploaded {formatDateTime(payment.proofUploadedAt)}</p>
            )}
          </>
        ) : (
          <p className="rounded-xl border border-dashed border-[var(--admin-border)] p-4 text-sm text-[var(--admin-muted)]">
            No photo uploaded.
          </p>
        )}
      </SectionCard>

      <SectionCard title="Items">
        {order.items.length > 0 ? (
          <ul className="divide-y divide-[var(--admin-border)]">
            {order.items.map((item, index) => (
              <li key={`${item.productName}-${item.productUnit}-${index}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="break-words text-sm font-bold text-[var(--admin-heading)]">{item.productName}</p>
                  <p className="text-xs text-[var(--admin-muted)]">{item.quantity} × {item.productUnit} · {formatRupiah(item.price)} per unit</p>
                </div>
                <p className="ml-auto whitespace-nowrap text-sm font-semibold tabular-nums text-[var(--admin-heading)]">{formatRupiah(item.subTotal)}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-[var(--admin-muted)]">No items recorded.</p>}
      </SectionCard>

      <SectionCard
        title="Decision"
        subtitle={
          canDecide
            ? "Accepting releases the order. Rejecting cancels it and the customer sees your reason."
            : !payment
              ? "Payment details are unavailable, so a decision cannot be submitted right now."
              : payment.status === "WAITING_PAYMENT"
                ? "Waiting for the customer to select a payment method and submit confirmation before you can accept or reject."
                : `This payment is already ${payment.status.replaceAll("_", " ").toLowerCase()} and can no longer be changed.`
        }
      >
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link href={PAYMENTS_HREF} className={secondaryButtonClass}>
            Back to payment inbox
          </Link>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={!canDecide}
              onClick={() => { setRejectReason(""); setDecision("reject"); }}
              className={`${dangerButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              Reject payment
            </button>
            <button
              type="button"
              disabled={!canDecide}
              onClick={() => setDecision("approve")}
              className={`${primaryButtonClass} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              Accept payment
            </button>
          </div>
        </div>
      </SectionCard>

      <dialog
        ref={dialog}
        aria-labelledby="payment-decision-title"
        onCancel={(event) => { event.preventDefault(); if (!acting) setDecision(null); }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-[24px] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6 text-[var(--admin-text)] shadow-[var(--admin-shadow-elevated)] backdrop:bg-black/45"
      >
        <h3 id="payment-decision-title" className="mb-3 font-headline text-lg font-extrabold text-[var(--admin-heading)]">
          {decision === "approve" ? "Accept this payment?" : "Reject this payment?"}
        </h3>
        <p className="text-sm">
          {decision === "approve"
            ? `Confirm you received ${formatRupiah(payment?.amount ?? order.grandTotal)} for order ${order.orderId}.`
            : `Rejecting payment for order ${order.orderId} will cancel the order.`}
        </p>
        {decision === "reject" && (
          <label className={`${labelClass} mt-4`}>
            Reason shared with the customer (optional)
            <textarea value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} rows={3} maxLength={255} className={`${inputClass} mt-1`} />
          </label>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => setDecision(null)} disabled={acting} className={secondaryButtonClass}>Cancel</button>
          <button type="button" onClick={submitDecision} disabled={acting} className={decision === "approve" ? primaryButtonClass : dangerButtonClass}>
            {acting ? "Saving…" : decision === "approve" ? "Accept payment" : "Reject payment"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
