"use client";

import Link from "next/link";
import { ApiProduct } from "../../../types/api";
import {
  NO_IMAGE_SVG,
  formatRupiah,
  formatShortUnit,
  resolveProductImage,
  splitProductUnits,
} from "./homeHelpers";

interface StorefrontProductCardProps {
  product: ApiProduct;
  badgeLabel: string;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onQuickAdd: (product: ApiProduct) => void;
  className?: string;
}

export default function StorefrontProductCard({
  product,
  badgeLabel,
  isWishlisted,
  onToggleWishlist,
  onQuickAdd,
  className = "w-[172px] shrink-0 md:w-auto",
}: StorefrontProductCardProps) {
  const productId = product.productId || product.id || product.productName;
  const isAvailable = product.status === "AVAILABLE" || product.status === "NEW";
  const { retailUnit, wholesaleUnit } = splitProductUnits(product.unitList);
  const hasDiscount =
    retailUnit?.discountPrice != null &&
    retailUnit.discountPrice > 0 &&
    retailUnit.discountPrice < retailUnit.sellPrice;
  const displayRetailPrice = hasDiscount ? retailUnit!.discountPrice! : retailUnit?.sellPrice ?? 0;

  return (
    <article
      data-component-id="card-action"
      data-component-type="card"
      data-component-variant="action"
      className={`${className} bg-light-surface-card border border-light-outline-variant rounded-stitch-lg p-gutter-md flex flex-col justify-between gap-gutter-sm hover:border-sage-border transition-colors duration-state-change ease-state-change`}
    >
      <div>
        <Link href={`/product/${productId}`} className="block group">
          <div className="relative bg-light-surface rounded-stitch-md aspect-square overflow-hidden mb-gutter-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveProductImage(product.url)}
              alt={product.altText || product.productName}
              className="w-full h-full object-cover transition-transform duration-surface-enter ease-surface-enter group-hover:scale-105"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = NO_IMAGE_SVG;
              }}
            />
            <span
              className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-stitch-sm font-stitch-label text-label-sm ${
                isAvailable
                  ? "bg-stitch-primary text-stitch-on-primary"
                  : "bg-light-on-surface-variant text-white"
              }`}
            >
              {isAvailable ? badgeLabel : "Habis"}
            </span>
          </div>
          <h3 className="font-stitch-title text-title-sm text-light-on-surface line-clamp-2 min-h-[36px] group-hover:text-stitch-primary transition-colors duration-state-change ease-state-change">
            {product.productName}
          </h3>
        </Link>
      </div>

      <div className="flex flex-col gap-gutter-xs">
        {retailUnit ? (
          <div>
            <div className="flex items-baseline gap-1 flex-wrap">
              <span className="font-stitch-title text-title-md font-bold text-light-on-surface tabular-nums">
                {formatRupiah(displayRetailPrice)}
              </span>
              <span className="font-stitch-body text-body-sm text-light-on-surface-variant">
                / {formatShortUnit(retailUnit.unit)}
              </span>
            </div>
            {hasDiscount && (
              <span className="font-stitch-body text-body-sm text-light-on-surface-variant line-through tabular-nums">
                {formatRupiah(retailUnit.sellPrice)}
              </span>
            )}
          </div>
        ) : (
          <span className="font-stitch-body text-body-sm text-light-on-surface-variant">
            Lihat detail harga
          </span>
        )}

        {wholesaleUnit ? (
          <div className="bg-stitch-secondary-container border border-sage-border rounded-stitch px-gutter-sm py-1.5">
            <span className="block font-stitch-label text-label-sm text-stitch-on-secondary-container uppercase">
              GROSIR
            </span>
            <span className="block font-stitch-title text-title-sm font-bold text-stitch-on-secondary-container tabular-nums">
              {formatRupiah(wholesaleUnit.sellPrice)}{" "}
              <span className="font-normal text-body-sm">
                / {formatShortUnit(wholesaleUnit.unit)}
              </span>
            </span>
          </div>
        ) : (
          <div className="bg-light-surface-subtle border border-light-outline-variant rounded-stitch px-gutter-sm py-1.5">
            <span className="block font-stitch-label text-label-sm text-light-on-surface-variant uppercase truncate">
              {product.category || "TOKO GO!"}
            </span>
            <span className="block font-stitch-body text-body-sm text-light-on-surface-variant">
              Satuan tersedia
            </span>
          </div>
        )}
      </div>

      <footer className="flex items-center justify-between pt-gutter-xs">
        <button
          type="button"
          onClick={() => onToggleWishlist(productId)}
          aria-label={`Simpan ${product.productName} ke favorit`}
          aria-pressed={isWishlisted}
          className={`inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-card border transition-colors duration-state-change ease-state-change ${
            isWishlisted
              ? "text-vermilion border-vermilion"
              : "text-light-on-surface-variant border-light-outline-variant hover:border-stitch-primary hover:text-stitch-primary"
          }`}
        >
          <span
            className="material-symbols-outlined text-[18px]"
            style={{ fontVariationSettings: isWishlisted ? "'FILL' 1" : "'FILL' 0" }}
            aria-hidden="true"
          >
            favorite
          </span>
        </button>

        <button
          type="button"
          onClick={() => onQuickAdd(product)}
          disabled={!isAvailable}
          aria-label={`Tambah ${product.productName} ke keranjang`}
          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover transition-colors duration-state-change ease-state-change disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            add
          </span>
        </button>
      </footer>
    </article>
  );
}
