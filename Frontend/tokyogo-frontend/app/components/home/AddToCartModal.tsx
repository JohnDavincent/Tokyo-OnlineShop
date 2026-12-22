"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ApiProduct } from "../../../types/api";
import { normalizeUnit } from "../../../services/config";
import { addToCart, AuthRequiredError } from "../../../services/cartservice";
import { useAuth } from "../../../hooks/useAuth";
import LoginPromptModal from "../LoginPromptModal";
import { formatRupiah, formatShortUnit } from "./homeHelpers";

interface AddToCartModalProps {
  product: ApiProduct;
  onClose: () => void;
  onAdded?: () => void;
}

const unitDotColor: Record<string, string> = {
  Pcs: "bg-stitch-primary",
  Pack: "bg-blue-600",
  Box: "bg-vermilion",
};

export default function AddToCartModal({ product, onClose, onAdded }: AddToCartModalProps) {
  const { user } = useAuth();
  const [quantities, setQuantities] = useState<Record<string, number | string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);

  const productId = product.productId || product.id || "";

  function change(unit: string, delta: number) {
    setQuantities((prev) => {
      const current =
        typeof prev[unit] === "number" ? prev[unit] : parseInt((prev[unit] as string) || "0", 10) || 0;
      return {
        ...prev,
        [unit]: Math.max(0, current + delta),
      };
    });
  }

  function handleInput(unit: string, raw: string) {
    if (raw === "") {
      setQuantities((prev) => ({ ...prev, [unit]: "" }));
      return;
    }
    const val = parseInt(raw, 10);
    setQuantities((prev) => ({ ...prev, [unit]: Number.isNaN(val) || val < 0 ? 0 : val }));
  }

  const total =
    product.unitList?.reduce((acc, unitItem) => {
      const normUnit = normalizeUnit(unitItem.unit);
      const qRaw = quantities[normUnit] ?? 0;
      const q = typeof qRaw === "number" ? qRaw : parseInt((qRaw as string) || "0", 10) || 0;
      const unitPrice =
        unitItem.discountPrice && unitItem.discountPrice > 0
          ? unitItem.discountPrice
          : unitItem.sellPrice;
      return acc + unitPrice * q;
    }, 0) || 0;

  const hasItems = Object.values(quantities).some((qRaw) => {
    const q = typeof qRaw === "number" ? qRaw : parseInt((qRaw as string) || "0", 10) || 0;
    return q > 0;
  });

  async function handleSubmit() {
    if (!user) {
      setShowLoginPrompt(true);
      return;
    }
    if (!hasItems || submitting) return;
    setSubmitting(true);
    try {
      for (const [unit, qRaw] of Object.entries(quantities)) {
        const q = typeof qRaw === "number" ? qRaw : parseInt((qRaw as string) || "0", 10) || 0;
        if (q > 0) {
          const unitItem = product.unitList?.find((u) => normalizeUnit(u.unit) === unit);
          await addToCart({
            productId,
            quantity: q,
            unit: [unitItem?.unit || unit],
          });
        }
      }
      toast.success(`${product.productName} ditambahkan ke keranjang`);
      onAdded?.();
      onClose();
    } catch (e) {
      if (e instanceof AuthRequiredError) {
        setShowLoginPrompt(true);
        return;
      }
      console.error("Failed to add to cart:", e);
      toast.error(e instanceof Error ? e.message : "Gagal menambahkan ke keranjang");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center bg-black/45 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-t-stitch-xl sm:rounded-stitch-xl bg-light-surface-card border border-light-outline-variant px-6 pb-8 pt-6 shadow-[0_24px_60px_rgba(30,36,33,0.18)]">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-light-outline-variant sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="inline-block px-2 py-0.5 rounded-full bg-stitch-secondary-container border border-sage-border font-stitch-label text-label-sm text-stitch-on-secondary-container uppercase">
              {product.category || "Produk"}
            </span>
            <h3 className="mt-2 font-stitch-headline text-headline-md text-light-on-surface leading-snug">
              {product.productName}
            </h3>
            {productId && (
              <Link
                href={`/product/${productId}`}
                className="mt-1 inline-flex items-center gap-0.5 font-stitch-label text-label-md text-stitch-primary hover:underline"
              >
                Lihat detail lengkap
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  chevron_right
                </span>
              </Link>
            )}
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:border-stitch-primary hover:text-stitch-primary transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="my-4 h-px bg-light-outline-variant" />

        <div className="flex flex-col gap-gutter-sm">
          {product.unitList?.map((unitItem) => {
            const normUnit = normalizeUnit(unitItem.unit);
            const shortLabel = formatShortUnit(unitItem.unit);
            const unavailable = unitItem.status !== "AVAILABLE";
            const rawQty = quantities[normUnit] ?? 0;
            const numericQty =
              typeof rawQty === "number" ? rawQty : parseInt(rawQty || "0", 10) || 0;
            const unitPrice =
              unitItem.discountPrice && unitItem.discountPrice > 0
                ? unitItem.discountPrice
                : unitItem.sellPrice;

            return (
              <div
                key={unitItem.unit}
                className={`flex items-center justify-between gap-3 rounded-stitch-md border px-3.5 py-3 ${
                  unavailable
                    ? "border-light-outline-variant bg-light-surface-subtle opacity-55"
                    : "border-light-outline-variant bg-light-surface"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${
                        unavailable ? "bg-light-on-surface-variant" : unitDotColor[normUnit] || "bg-stitch-primary"
                      }`}
                    />
                    <span className="font-stitch-label text-label-sm uppercase text-light-on-surface-variant">
                      {shortLabel}
                      {unitItem.convertQuantity > 1 ? ` (${unitItem.convertQuantity} pcs)` : ""}
                    </span>
                  </div>
                  <p className="mt-1 font-stitch-title text-title-md font-bold text-light-on-surface tabular-nums">
                    {unavailable ? "Tidak tersedia" : formatRupiah(unitPrice)}
                  </p>
                </div>

                <div
                  className={`flex items-center rounded-stitch border ${
                    unavailable
                      ? "pointer-events-none border-light-outline-variant bg-light-surface-subtle"
                      : "border-sage-border bg-light-surface-card"
                  }`}
                >
                  <button
                    type="button"
                    aria-label={`Kurangi ${shortLabel}`}
                    disabled={unavailable || numericQty === 0}
                    onClick={() => change(normUnit, -1)}
                    className="flex h-8 w-8 items-center justify-center text-light-on-surface-variant hover:text-stitch-primary disabled:opacity-35"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="0"
                    disabled={unavailable}
                    value={rawQty}
                    onChange={(e) => handleInput(normUnit, e.target.value)}
                    className="w-10 bg-transparent text-center font-stitch-title text-title-sm font-bold text-light-on-surface outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    aria-label={`Tambah ${shortLabel}`}
                    disabled={unavailable}
                    onClick={() => change(normUnit, 1)}
                    className="flex h-8 w-8 items-center justify-center text-light-on-surface-variant hover:text-stitch-primary disabled:opacity-35"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {hasItems ? (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-stitch-md bg-stitch-secondary-container border border-sage-border px-4 py-3">
            <div>
              <p className="font-stitch-label text-label-sm uppercase text-stitch-on-secondary-container">
                Estimasi Total
              </p>
              <p className="mt-0.5 font-stitch-title text-headline-md font-bold text-stitch-primary tabular-nums">
                {formatRupiah(total)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="rounded-full bg-stitch-primary px-5 py-2.5 font-stitch-label text-label-lg text-stitch-on-primary hover:bg-primary-hover transition-colors duration-state-change ease-state-change disabled:opacity-60"
            >
              {submitting ? "Menambah…" : "Tambah ke Keranjang"}
            </button>
          </div>
        ) : (
          <p className="mt-5 text-center font-stitch-body text-body-sm text-light-on-surface-variant">
            Pilih jumlah satuan di atas untuk menambahkan ke keranjang.
          </p>
        )}
      </div>

      <LoginPromptModal isOpen={showLoginPrompt} onClose={() => setShowLoginPrompt(false)} />
    </div>
  );
}
