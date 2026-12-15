"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminAuthRequiredError } from "../../../../services/adminAuth";
import { getAdminPaymentInbox } from "../../../../services/adminPaymentService";
import { getAdminTransactionList } from "../../../../services/adminTransactionService";
import type { TransactionStatus } from "../../../../services/transactionService";
import {
  EmptyState,
  LoadingState,
  StatusBadge,
  inputClass,
  labelClass,
  secondaryButtonClass,
  tdClass,
  thClass,
} from "../../components/ui";
import { formatDateTime, formatRupiah } from "../../lib/format";

const STATUS_OPTIONS: Array<{ value: TransactionStatus | "ALL"; label: string }> = [
  { value: "ALL", label: "All statuses" },
  { value: "WAITING_PAYMENT", label: "Waiting for payment" },
  { value: "WAITING_CONFIRMATION", label: "Waiting for confirmation" },
  { value: "SUCCESS", label: "Successful" },
  { value: "FAILED", label: "Failed" },
  { value: "EXPIRED", label: "Expired" },
  { value: "PENDING", label: "Pending" },
];

const PAGE_SIZE = 20;

interface OrderRow {
  transactionId: string;
  orderId: string;
  name: string | null;
  phone?: string;
  date: string;
  total: number;
  status: string;
  itemCount?: number;
  hasProof?: boolean;
}

export default function AdminTransactionsPage() {
  const router = useRouter();
  const [reviewQueue, setReviewQueue] = useState(false);
  const [statusFilter, setStatusFilter] = useState<TransactionStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [lookupId, setLookupId] = useState("");
  const [page, setPage] = useState(1);
  const [request, setRequest] = useState(0);

  const [rows, setRows] = useState<OrderRow[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const invalidDates = !reviewQueue && !!startDate && !!endDate && startDate > endDate;

  useEffect(() => {
    if (invalidDates) return;
    const controller = new AbortController();
    const { signal } = controller;
    const keyword = search.trim();

    async function load() {
      setLoading(true);
      setError(null);
      try {
        if (reviewQueue) {
          const data = await getAdminPaymentInbox({
            currentPage: page, pageSize: PAGE_SIZE, status: "WAITING_CONFIRMATION", keyword,
          }, signal);
          if (signal.aborted) return;
          setRows(data.items.map((item) => ({
            transactionId: item.transactionId,
            orderId: item.orderId,
            name: item.payerName,
            date: item.submittedAt ?? item.createdAt,
            total: item.amount,
            status: item.status,
            hasProof: Boolean(item.proofImageUrl),
          })));
          setTotalPages(data.total_pages);
          setTotalItems(data.total_items);
        } else {
          const data = await getAdminTransactionList({
            currentPage: page, pageSize: PAGE_SIZE, status: statusFilter, keyword, startDate, endDate,
          }, signal);
          if (signal.aborted) return;
          setRows(data.items.map((item) => ({
            transactionId: item.transactionId,
            orderId: item.orderId,
            name: item.customerName,
            phone: item.customerPhone,
            date: item.createdAt,
            total: item.grandTotal,
            status: item.status,
            itemCount: item.itemCount,
          })));
          setTotalPages(data.total_pages);
          setTotalItems(data.total_items);
        }
      } catch (cause) {
        if (signal.aborted) return;
        if (cause instanceof AdminAuthRequiredError) {
          router.replace("/admin/login");
          return;
        }
        setError(cause instanceof Error ? cause.message : "Could not load transactions.");
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }

    const timer = setTimeout(load, keyword ? 300 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [reviewQueue, search, statusFilter, startDate, endDate, invalidDates, page, request, router]);

  function switchQueue(needsReview: boolean) {
    if (reviewQueue === needsReview) return;
    setReviewQueue(needsReview);
    setSearch("");
    setPage(1);
    setLoading(true);
  }

  function openTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = lookupId.trim();
    if (id) router.push(`/admin/transactions/${encodeURIComponent(id)}`);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-headline text-2xl font-extrabold tracking-tight text-[var(--admin-heading)]">Orders & payments</h2>
          <p className="mt-1 text-sm text-[var(--admin-muted)]">Review customer payments and track the outcome of each order.</p>
        </div>
        <form onSubmit={openTransaction} className="flex w-full items-end gap-2 sm:w-auto">
          <label className={`${labelClass} min-w-0 flex-1`}>
            Transaction ID
            <input required value={lookupId} onChange={(event) => setLookupId(event.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <button type="submit" className={secondaryButtonClass}>Open</button>
        </form>
      </div>

      <div className="overflow-hidden rounded-[20px] border border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-[var(--admin-shadow-card)]">
        <div className="flex flex-wrap gap-2 border-b border-[var(--admin-border)] px-4 py-3 sm:px-6" role="group" aria-label="Transaction view">
          {[{ review: false, label: "All transactions" }, { review: true, label: "Needs review" }].map(({ review, label }) => (
            <button
              key={label}
              type="button"
              aria-pressed={reviewQueue === review}
              onClick={() => switchQueue(review)}
              className={`min-h-11 rounded-xl px-4 text-sm font-bold ${reviewQueue === review
                ? "bg-[var(--admin-primary-soft)] text-[var(--admin-primary)]"
                : "text-[var(--admin-muted)] hover:bg-[var(--admin-surface-2)]"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3 border-b border-[var(--admin-border)] p-4 sm:px-6">
          <label className={`${labelClass} w-full sm:w-56`}>
            {reviewQueue ? "Order ID or payer" : "Order ID or customer"}
            <input
              type="search"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); setLoading(true); }}
              className={`${inputClass} mt-1`}
            />
          </label>
          {!reviewQueue && (
            <>
              <label className={`${labelClass} w-full sm:w-auto`}>
                Order status
                <select
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value as TransactionStatus | "ALL");
                    setPage(1);
                    setLoading(true);
                  }}
                  className={`${inputClass} mt-1`}
                >
                  {STATUS_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className={labelClass}>
                From date
                <input type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setPage(1); setLoading(true); }} className={`${inputClass} mt-1`} />
              </label>
              <label className={labelClass}>
                To date
                <input type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setPage(1); setLoading(true); }} className={`${inputClass} mt-1`} />
              </label>
            </>
          )}
          <button
            type="button"
            className={`${secondaryButtonClass} sm:ml-auto`}
            onClick={() => { setLoading(true); setRequest((value) => value + 1); }}
            disabled={invalidDates || loading}
          >
            Refresh
          </button>
        </div>

        {invalidDates ? (
          <p role="alert" className="p-6 text-sm text-[var(--admin-danger)]">The end date must be on or after the start date.</p>
        ) : loading ? (
          <div role="status"><LoadingState label={reviewQueue ? "Loading payments to review…" : "Loading transactions…"} /></div>
        ) : error ? (
          <p role="alert" className="p-6 text-sm text-[var(--admin-danger)]">{error}</p>
        ) : rows.length === 0 ? (
          <EmptyState title={reviewQueue && !search.trim() ? "No payments are waiting for review" : "No results match your filters"} />
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={reviewQueue ? "Payments to review" : "All transactions"}>
            <table className="w-full min-w-[720px]">
              <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-2)]">
                <tr>
                  <th scope="col" className={thClass}>Order</th>
                  <th scope="col" className={thClass}>{reviewQueue ? "Payer" : "Customer"}</th>
                  <th scope="col" className={thClass}>{reviewQueue ? "Submitted" : "Placed"}</th>
                  <th scope="col" className={thClass}>{reviewQueue ? "Payment proof" : "Items"}</th>
                  <th scope="col" className={thClass}>Total</th>
                  <th scope="col" className={thClass}>Status</th>
                  <th scope="col" className={`${thClass} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {rows.map((row) => (
                  <tr key={row.transactionId} className="hover:bg-[var(--admin-surface-2)]/60">
                    <th scope="row" className={`${tdClass} text-left font-bold text-[var(--admin-heading)]`}>{row.orderId}</th>
                    <td className={tdClass}>
                      <p>{row.name || "—"}</p>
                      {row.phone && <p className="text-xs text-[var(--admin-muted)]">{row.phone}</p>}
                    </td>
                    <td className={tdClass}>{formatDateTime(row.date)}</td>
                    <td className={tdClass}>{reviewQueue ? (row.hasProof ? "Attached" : "No upload") : row.itemCount}</td>
                    <td className={`${tdClass} whitespace-nowrap font-bold tabular-nums`}>{formatRupiah(row.total)}</td>
                    <td className={tdClass}><StatusBadge status={row.status} /></td>
                    <td className={`${tdClass} text-right`}>
                      <Link
                        href={`/admin/transactions/${row.transactionId}`}
                        aria-label={`${reviewQueue ? "Review" : "View"} order ${row.orderId}`}
                        className="inline-flex min-h-11 items-center whitespace-nowrap font-bold text-[var(--admin-primary)] hover:underline"
                      >
                        {reviewQueue ? "Review payment" : "View order"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!invalidDates && !loading && !error && (totalItems > 0 || page > 1) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--admin-border)] px-4 py-3 sm:px-6">
            <p className="text-sm text-[var(--admin-muted)]">{totalItems} {reviewQueue ? "payments" : "orders"}</p>
            {(totalPages > 1 || page > 1) && (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={secondaryButtonClass} disabled={page === 1} onClick={() => { setLoading(true); setPage(page - 1); }}>Previous</button>
                <span className="px-2 text-sm text-[var(--admin-muted)]">Page {page}{totalPages >= page ? ` of ${totalPages}` : ""}</span>
                <button type="button" className={secondaryButtonClass} disabled={page >= totalPages} onClick={() => { setLoading(true); setPage(page + 1); }}>Next</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
