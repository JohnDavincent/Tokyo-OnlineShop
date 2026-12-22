"use client";

import { UserAddress } from "../../../services/authService";
import { CartListItem } from "../../../services/cartservice";
import { normalizeUnit } from "../../../services/config";
import {
  DeliveryMethod,
  DeliveryMethodOption,
  TransactionResponse,
} from "../../../services/transactionService";
import {
  NO_IMAGE_SVG,
  formatRupiah,
  resolveProductImage,
} from "../../components/home/homeHelpers";

export function CheckoutReviewModal({
  isOpen,
  onClose,
  onConfirm,
  items,
  grandTotal,
  selectedAddress,
  selectedDelivery,
  isProcessing,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  items: CartListItem[];
  grandTotal: number;
  selectedAddress: UserAddress | null;
  selectedDelivery: DeliveryMethodOption;
  isProcessing: boolean;
}) {
  if (!isOpen) return null;

  const addr = selectedAddress;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[500px] overflow-hidden rounded-t-stitch-xl sm:rounded-stitch-xl bg-light-surface-card border border-light-outline-variant shadow-[0_24px_60px_rgba(30,36,33,0.18)] flex flex-col max-h-[92dvh] sm:max-h-[90vh]">
        <div className="shrink-0 px-gutter-xl pt-gutter-lg pb-gutter-md flex items-center justify-between border-b border-light-outline-variant">
          <div>
            <h2 className="font-stitch-headline text-headline-md text-light-on-surface">
              Tinjau Pesanan Anda
            </h2>
            <p className="font-stitch-body text-body-sm text-light-on-surface-variant mt-0.5">
              Pastikan metode kirim &amp; rincian barang sudah sesuai
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:border-stitch-primary hover:text-stitch-primary transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
          {/* Metode Pengiriman */}
          <div>
            <p className="font-stitch-label text-label-sm uppercase text-light-on-surface-variant mb-gutter-sm">
              Metode Pengiriman
            </p>
            <div className="flex items-center gap-gutter-md rounded-stitch-md border border-sage-border bg-stitch-secondary-container p-gutter-md">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-light-surface-card text-stitch-primary">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  local_shipping
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-stitch-title text-title-sm text-light-on-surface">
                  {selectedDelivery.label}
                </p>
                <p className="font-stitch-body text-body-sm text-stitch-on-secondary-container mt-0.5">
                  {selectedDelivery.description}
                </p>
              </div>
            </div>
          </div>

          {/* Alamat / Lokasi Pickup */}
          <div>
            <p className="font-stitch-label text-label-sm uppercase text-light-on-surface-variant mb-gutter-sm">
              {selectedDelivery.requiresAddress ? "Dikirim Ke" : "Lokasi Pengambilan"}
            </p>
            {!selectedDelivery.requiresAddress ? (
              <div className="rounded-stitch-md border border-light-outline-variant bg-light-surface p-gutter-md flex items-start gap-gutter-md">
                <span className="material-symbols-outlined text-[20px] text-stitch-primary mt-0.5" aria-hidden="true">
                  storefront
                </span>
                <div>
                  <p className="font-stitch-title text-title-sm text-light-on-surface">
                    Toko Tokyo GO!
                  </p>
                  <p className="mt-0.5 font-stitch-body text-body-sm text-light-on-surface-variant">
                    Jl. Yos Sudarso Pelantar 1, Sei Guntung
                  </p>
                </div>
              </div>
            ) : addr ? (
              <div className="rounded-stitch-md border border-light-outline-variant bg-light-surface p-gutter-md flex items-start gap-gutter-md">
                <span className="material-symbols-outlined text-[20px] text-stitch-primary mt-0.5" aria-hidden="true">
                  location_on
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-gutter-xs flex-wrap">
                    <span className="font-stitch-title text-title-sm text-light-on-surface">
                      {addr.recipientName}
                    </span>
                    {addr.isDefaultShipping && (
                      <span className="rounded-full bg-stitch-secondary-container border border-sage-border px-2 py-0.5 font-stitch-label text-label-sm text-stitch-on-secondary-container">
                        Utama
                      </span>
                    )}
                  </div>
                  <p className="font-stitch-body text-body-sm text-light-on-surface-variant mt-0.5">
                    {addr.recipientPhoneNumber}
                  </p>
                  <p className="mt-1 font-stitch-body text-body-sm text-light-on-surface leading-snug">
                    {addr.address}, {addr.city}, {addr.province} {addr.postalCode}
                  </p>
                  {addr.notes && (
                    <p className="mt-1 font-stitch-body text-body-sm italic text-light-on-surface-variant">
                      Catatan: {addr.notes}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-stitch-md border border-dashed border-light-outline-variant bg-light-surface p-gutter-lg text-center">
                <p className="font-stitch-body text-body-sm text-light-on-surface-variant">
                  Belum ada alamat dipilih
                </p>
              </div>
            )}
          </div>

          {/* Items */}
          <div>
            <p className="font-stitch-label text-label-sm uppercase text-light-on-surface-variant mb-gutter-sm">
              Daftar Barang ({items.length})
            </p>
            <div className="flex flex-col gap-gutter-sm">
              {items.map((item, idx) => {
                const normUnit = normalizeUnit(item.productUnit);
                return (
                  <div
                    key={`${item.cartDetailId}-${idx}`}
                    className="flex items-center gap-gutter-md rounded-stitch-md border border-light-outline-variant bg-light-surface p-gutter-sm"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveProductImage(item.productUrl)}
                      alt={item.productName}
                      className="h-12 w-12 rounded-stitch-sm object-cover border border-light-outline-variant bg-light-surface-card shrink-0"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = NO_IMAGE_SVG;
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-stitch-title text-title-sm text-light-on-surface truncate">
                        {item.productName}
                      </p>
                      <p className="font-stitch-body text-body-sm text-light-on-surface-variant">
                        {item.quantity} × {normUnit}
                      </p>
                    </div>
                    <p className="font-stitch-title text-title-sm font-bold text-light-on-surface tabular-nums shrink-0">
                      {formatRupiah(item.price * item.quantity)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Total */}
          <div className="rounded-stitch-md border border-sage-border bg-stitch-secondary-container p-gutter-md flex items-center justify-between">
            <span className="font-stitch-label text-label-md uppercase text-stitch-on-secondary-container">
              Total Tagihan (Server)
            </span>
            <span className="font-stitch-headline text-headline-md text-stitch-primary tabular-nums">
              {formatRupiah(grandTotal)}
            </span>
          </div>
        </div>

        <div className="shrink-0 px-gutter-xl py-gutter-md border-t border-light-outline-variant bg-light-surface-card flex gap-gutter-md">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="flex-1 min-h-[44px] rounded-full border border-light-outline-variant bg-light-surface font-stitch-label text-label-md text-light-on-surface hover:border-stitch-primary transition-colors duration-state-change ease-state-change disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isProcessing}
            className="flex-[2] min-h-[44px] rounded-full bg-stitch-primary font-stitch-label text-label-lg text-stitch-on-primary hover:bg-primary-hover transition-colors duration-state-change ease-state-change disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {isProcessing ? (
              <>
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Memproses…
              </>
            ) : (
              "Buat Pesanan"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export function CheckoutConfirmationModal({
  result,
  deliveryOptions,
  onClose,
  onPayNow,
}: {
  result: TransactionResponse;
  deliveryOptions: DeliveryMethodOption[];
  onClose: () => void;
  onPayNow: () => void;
}) {
  const data = result.data;
  const addr = data.userAddress;
  const findDeliveryLabel = (method?: DeliveryMethod | null) =>
    deliveryOptions.find((item) => item.code === method)?.label ?? "Ambil di Toko";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-stitch-xl border border-light-outline-variant bg-light-surface-card shadow-[0_24px_60px_rgba(30,36,33,0.18)]">
        <div className="border-b border-light-outline-variant bg-stitch-secondary-container px-gutter-xl py-gutter-lg flex items-start justify-between gap-gutter-md">
          <div>
            <span className="inline-block px-2 py-0.5 rounded-full bg-light-surface-card border border-sage-border font-stitch-label text-label-sm text-stitch-on-secondary-container uppercase">
              Pesanan Dibuat
            </span>
            <h2 className="mt-2 font-stitch-headline text-headline-md text-light-on-surface">
              {result.message || "Pesanan berhasil dibuat"}
            </h2>
            <p className="mt-1 font-stitch-mono text-mono-sm text-light-on-surface-variant">
              ID: <span className="text-stitch-primary">{data.transactionId}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-light-surface-card border border-light-outline-variant text-light-on-surface-variant hover:text-stitch-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
          <div>
            <p className="font-stitch-label text-label-sm uppercase text-light-on-surface-variant mb-gutter-sm">
              Ringkasan Barang
            </p>
            <div className="flex flex-col gap-gutter-sm">
              {data.transactionDetail.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-stitch-md border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm"
                >
                  <div className="min-w-0 flex-1 pr-3">
                    <p className="font-stitch-title text-title-sm text-light-on-surface">
                      {item.productName}
                    </p>
                    <p className="font-stitch-body text-body-sm text-light-on-surface-variant mt-0.5 tabular-nums">
                      {item.quantity} × {item.productUnit} @ {formatRupiah(item.price)}
                    </p>
                  </div>
                  <p className="font-stitch-title text-title-sm font-bold text-light-on-surface tabular-nums shrink-0">
                    {formatRupiah(item.subTotal)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <p className="font-stitch-label text-label-sm uppercase text-light-on-surface-variant">
              Pengiriman ({findDeliveryLabel(data.deliveryMethod)})
            </p>
            {addr ? (
              <div className="rounded-stitch-md border border-light-outline-variant bg-light-surface p-gutter-md">
                <p className="font-stitch-title text-title-sm text-light-on-surface">
                  {addr.recipientName} • {addr.recipientPhoneNumber}
                </p>
                <p className="mt-1 font-stitch-body text-body-sm text-light-on-surface-variant leading-snug">
                  {addr.address}, {addr.city}
                  {addr.province ? `, ${addr.province}` : ""} {addr.postalCode}
                </p>
                {addr.notes && (
                  <p className="mt-1 font-stitch-body text-body-sm italic text-light-on-surface-variant">
                    Catatan: {addr.notes}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-stitch-md border border-light-outline-variant bg-light-surface p-gutter-md font-stitch-body text-body-sm text-light-on-surface-variant">
                Toko Tokyo GO! — Jl. Yos Sudarso Pelantar 1, Sei Guntung
              </div>
            )}
          </div>

          <div className="border-t border-light-outline-variant pt-gutter-md flex items-center justify-between">
            <span className="font-stitch-label text-label-md uppercase text-light-on-surface-variant">
              Total Pembayaran
            </span>
            <span className="font-stitch-headline text-headline-lg text-stitch-primary tabular-nums">
              {formatRupiah(data.GrandTotal)}
            </span>
          </div>

          <div className="rounded-stitch-md bg-sakura-soft px-gutter-md py-gutter-sm font-stitch-body text-body-sm text-on-sakura">
            Pesanan sudah dicatat dan menunggu pembayaran. Selesaikan pembayaran sebelum batas waktu berakhir.
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <button
              type="button"
              onClick={onPayNow}
              className="min-h-[48px] w-full rounded-full bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover font-stitch-label text-label-lg transition-colors duration-state-change ease-state-change"
            >
              Bayar Sekarang
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] w-full rounded-full border border-light-outline-variant bg-light-surface text-light-on-surface hover:border-stitch-primary font-stitch-label text-label-md transition-colors duration-state-change ease-state-change"
            >
              Bayar Nanti
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
