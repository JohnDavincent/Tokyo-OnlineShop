"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AdminPaymentItem,
  getAdminPaymentInbox,
} from "../../../../services/adminPaymentService";
import type { PaymentStatus } from "../../../../services/paymentService";
import {
  EmptyState,
  LoadingState,
  StatusBadge,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  tdClass,
  thClass,
} from "../../components/ui";
import { formatDateTime, formatRupiah } from "../../lib/format";

const STATUS_TABS: Array<{ value: PaymentStatus | "ALL"; label: string }> = [
  { value: "WAITING_CONFIRMATION", label: "Inbox" },
  { value: "WAITING_PAYMENT", label: "Awaiting payment" },
  { value: "PAID", label: "Accepted" },
  { value: "REJECTED", label: "Rejected" },
  { value: "EXPIRED", label: "Expired" },
  { value: "ALL", label: "All" },
];

export default function AdminPaymentsPage() {
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | "ALL">("WAITING_CONFIRMATION");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [payments, setPayments] = useState<AdminPaymentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedSearch(search), 500);
    return () => clearTimeout(handler);
  }, [search]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAdminPaymentInbox({
        currentPage: 1,
        pageSize: 50,
        status: statusFilter,
        keyword: debouncedSearch.trim(),
      });
      setPayments(data.items || []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load payments");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, debouncedSearch]);

  useEffect(() => {
    load();
  }, [load]);

  // New payments arrive without any action from the admin, so refresh the inbox on a timer.
  useEffect(() => {
    if (statusFilter !== "WAITING_CONFIRMATION") return;
    const poll = setInterval(load, 20000);
    return () => clearInterval(poll);
  }, [statusFilter, load]);

  const inboxCount = payments.filter((p) => p.status === "WAITING_CONFIRMATION").length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-lg font-extrabold tracking-[-0.03em] text-[var(--admin-heading)]">
            Payment inbox
          </h2>
          <p className="mt-0.5 text-xs text-[var(--admin-muted)]">
            Open a payment to check the photo and total, then accept or reject it.
          </p>
        </div>

        <input
          type="search"
          placeholder="Search order ID or sender…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${inputClass} w-64`}
        />
      </div>

      {/* Status tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                active
                  ? "bg-[var(--admin-primary)] text-[var(--admin-on-primary)]"
                  : "border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)]"
              }`}
            >
              {tab.label}
              {tab.value === "WAITING_CONFIRMATION" && inboxCount > 0 && statusFilter === "WAITING_CONFIRMATION" && (
                <span className="rounded-full bg-white/25 px-2 py-0.5 text-[0.65rem] font-extrabold">
                  {inboxCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-[20px] border border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-[var(--admin-shadow-card)]">
        {loading ? (
          <LoadingState label="Loading payments…" />
        ) : payments.length === 0 ? (
          <EmptyState
            title="Nothing here"
            hint={
              statusFilter === "WAITING_CONFIRMATION"
                ? "No payments are waiting for your decision."
                : "No payments match this filter."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-2)]">
                <tr>
                  <th className={thClass}>Order</th>
                  <th className={thClass}>Amount</th>
                  <th className={thClass}>Method</th>
                  <th className={thClass}>Sender</th>
                  <th className={thClass}>Submitted</th>
                  <th className={thClass}>Status</th>
                  <th className={`${thClass} text-right`}>Details</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => {
                  const pending = payment.status === "WAITING_CONFIRMATION";
                  return (
                    <tr
                      key={payment.paymentId}
                      className="border-b border-[var(--admin-border)] last:border-0 hover:bg-[var(--admin-surface-2)]/60"
                    >
                      <td className={tdClass}>
                        <Link
                          href={`/admin/transactions/${payment.transactionId}`}
                          className="font-bold text-[var(--admin-heading)] hover:text-[var(--admin-primary)]"
                        >
                          {payment.orderId}
                        </Link>
                      </td>
                      <td className={`${tdClass} font-bold`}>{formatRupiah(payment.amount)}</td>
                      <td className={tdClass}>{payment.channelLabel ?? "—"}</td>
                      <td className={tdClass}>
                        <span className="block">{payment.payerName ?? "—"}</span>
                        {payment.payerNote && (
                          <span className="block max-w-[220px] truncate text-xs text-[var(--admin-muted)]">
                            {payment.payerNote}
                          </span>
                        )}
                      </td>
                      <td className={tdClass}>
                        {payment.submittedAt ? formatDateTime(payment.submittedAt) : "—"}
                      </td>
                      <td className={tdClass}>
                        <StatusBadge status={payment.status} />
                        {payment.status === "REJECTED" && payment.rejectionReason && (
                          <span className="mt-1 block max-w-[200px] truncate text-xs text-[var(--admin-muted)]">
                            {payment.rejectionReason}
                          </span>
                        )}
                      </td>
                      <td className={`${tdClass} text-right`}>
                        <Link
                          href={`/admin/transactions/${payment.transactionId}`}
                          className={`${pending ? primaryButtonClass : secondaryButtonClass} px-4 py-2`}
                        >
                          View details
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
