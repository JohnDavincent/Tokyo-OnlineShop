"use client";

import Link from "next/link";
import { CartListItem } from "../../../services/cartservice";
import { normalizeUnit } from "../../../services/config";
import {
  NO_IMAGE_SVG,
  formatRupiah,
  formatShortUnit,
  resolveProductImage,
} from "../../components/home/homeHelpers";

interface CartItemCardProps {
  item: CartListItem;
  convertQuantity?: number | null;
  isUpdating: boolean;
  isRemoving: boolean;
  onQuantityChange: (item: CartListItem, delta: number) => void;
  onRemove: (item: CartListItem) => void;
}

export default function CartItemCard({
  item,
  convertQuantity,
  isUpdating,
  isRemoving,
  onQuantityChange,
  onRemove,
}: CartItemCardProps) {
  const normUnit = normalizeUnit(item.productUnit);
  const shortUnit = formatShortUnit(item.productUnit);
  const isWholesale = normUnit === "Box" || (convertQuantity != null && convertQuantity > 1);
  const packSize = convertQuantity && convertQuantity > 1 ? convertQuantity : null;
  const lineSubtotal = item.price * item.quantity;

  return (
    <article
      className={`bg-light-surface-card border border-light-outline-variant rounded-stitch-md p-gutter-lg flex flex-col gap-gutter-md transition-opacity duration-state-change ease-state-change ${
        isRemoving ? "opacity-45" : ""
      }`}
    >
      {/* Layer 1: Header Row */}
      <div className="flex items-start gap-gutter-md">
        <Link href={`/product/${item.productId}`} className="shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolveProductImage(item.productUrl)}
            alt={item.productName}
            className="w-16 h-16 rounded-stitch-sm object-cover border border-light-outline-variant bg-light-surface"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = NO_IMAGE_SVG;
            }}
          />
        </Link>

        <div className="flex-1 min-w-0 pt-0.5">
          <Link
            href={`/product/${item.productId}`}
            className="font-stitch-title text-title-md text-light-on-surface line-clamp-2 text-balance hover:text-stitch-primary transition-colors duration-state-change ease-state-change"
          >
            {item.productName}
          </Link>
        </div>

        <button
          type="button"
          onClick={() => onRemove(item)}
          disabled={isRemoving}
          aria-label={`Hapus ${item.productName} dari keranjang`}
          className="w-11 h-11 -mt-1 -mr-2 rounded-full text-light-on-surface-variant hover:text-vermilion hover:bg-vermilion-soft inline-flex items-center justify-center shrink-0 transition-colors duration-state-change ease-state-change disabled:opacity-40"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            delete_outline
          </span>
        </button>
      </div>

      {/* Layer 2: Dedicated Unit & Price Breakdown */}
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span
            className={`px-gutter-sm py-1 rounded-full font-stitch-label text-label-sm inline-flex items-center ${
              isWholesale
                ? "bg-stitch-secondary-container border border-sage-border text-stitch-on-secondary-container"
                : "bg-light-surface border border-light-outline-variant text-light-on-surface"
            }`}
          >
            {isWholesale ? `GROSIR • Per ${shortUnit}` : `ECERAN • Per ${shortUnit}`}
          </span>
        </div>

        <div className="flex flex-wrap items-baseline gap-gutter-xs">
          <span className="font-stitch-title text-title-md font-bold text-light-on-surface tabular-nums">
            {formatRupiah(item.price)}
          </span>
          <span className="font-stitch-body text-body-sm text-light-on-surface-variant">
            / {shortUnit}
          </span>
        </div>

        <p className="font-stitch-body text-body-sm text-light-on-surface-variant tabular-nums">
          {packSize
            ? `Isi: ${packSize} pcs / ${shortUnit} • Total diterima: ${item.quantity * packSize} pcs`
            : `Satuan: ${shortUnit} • Total jumlah: ${item.quantity} ${shortUnit}`}
        </p>
      </div>

      {/* Layer 3: Bottom Action Row */}
      <div className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-md">
        <div className="flex flex-col">
          <span className="font-stitch-body text-body-sm text-light-on-surface-variant">
            Subtotal
          </span>
          <span className="font-stitch-title text-title-md font-bold text-light-on-surface tabular-nums">
            {formatRupiah(lineSubtotal)}
          </span>
        </div>

        <div className="inline-flex items-center gap-gutter-xs bg-light-surface border border-light-outline-variant rounded-full p-1">
          <button
            type="button"
            onClick={() => onQuantityChange(item, -1)}
            disabled={isUpdating || isRemoving}
            aria-label={`Kurangi jumlah ${shortUnit} ${item.productName}`}
            className="w-10 h-10 rounded-full bg-light-surface-card border border-light-outline-variant text-light-on-surface hover:border-stitch-primary hover:text-stitch-primary inline-flex items-center justify-center transition-colors duration-state-change ease-state-change disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              remove
            </span>
          </button>

          <span className="px-gutter-sm font-stitch-label text-label-md text-light-on-surface tabular-nums min-w-[68px] text-center">
            {isUpdating ? (
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-stitch-primary/25 border-t-stitch-primary" />
            ) : (
              `${item.quantity} ${shortUnit}`
            )}
          </span>

          <button
            type="button"
            onClick={() => onQuantityChange(item, 1)}
            disabled={isUpdating || isRemoving}
            aria-label={`Tambah jumlah ${shortUnit} ${item.productName}`}
            className="w-10 h-10 rounded-full bg-light-surface-card border border-light-outline-variant text-stitch-primary hover:border-stitch-primary inline-flex items-center justify-center transition-colors duration-state-change ease-state-change disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}
