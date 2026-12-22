"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { ApiCategory, ApiProduct } from "../types/api";
import { getCategories } from "../services/categoryService";
import {
  getArrivalProducts,
  getHotProducts,
  getNewProducts,
  getProducts,
} from "../services/productService";
import { getCartCount } from "../services/cartservice";
import { getDeliveryMethods, getTransactionList } from "../services/transactionService";
import { isLoggedIn } from "../services/authFetch";
import {
  ANNOUNCEMENT_TICKER_MOCK,
  FLASH_SALE_MOCK,
  PRICE_ALERT_MOCK,
  PROMO_BANNERS_MOCK,
  STORE_STATUS_MOCK,
} from "../services/homeMocks";
import { useAuth } from "../hooks/useAuth";
import AddToCartModal from "./components/home/AddToCartModal";
import FloatingBottomNav from "./components/home/FloatingBottomNav";
import StorefrontProductCard from "./components/home/StorefrontProductCard";
import {
  NO_IMAGE_SVG,
  formatRupiah,
  getCategoryIcon,
  splitCountdown,
} from "./components/home/homeHelpers";

function SakuraClusterIcon({ className = "w-3.5 h-3.5 text-sakura-blush shrink-0" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className}>
      <path
        fill="currentColor"
        d="M12 2c1.5 2.5 1.5 5 0 7-1.5-2-1.5-4.5 0-7Zm0 13c1.5 2 1.5 4.5 0 7-1.5-2.5-1.5-5 0-7Zm10-3c-2.5 1.5-5 1.5-7 0 2-1.5 4.5-1.5 7 0ZM9 12c-2 1.5-4.5 1.5-7 0 2.5-1.5 5-1.5 7 0Zm9.5-6.5c-.8 2.7-2.6 4.5-5.3 5.3.8-2.7 2.6-4.5 5.3-5.3Zm-7.7 7.7c-.8 2.7-2.6 4.5-5.3 5.3.8-2.7 2.6-4.5 5.3-5.3Z"
      />
    </svg>
  );
}

const emptySubscribe = () => () => {};

function getCurrentTimeMeta() {
  const now = new Date();
  const hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const isOpen = hours >= STORE_STATUS_MOCK.openHour && hours < STORE_STATUS_MOCK.closeHour;
  return {
    timeLabel: `${String(hours).padStart(2, "0")}.${minutes}`,
    isOpen,
  };
}

export default function HomePage() {
  const { user } = useAuth();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const authedUser = mounted ? user : null;

  // Live store/session states
  const [timeMeta, setTimeMeta] = useState({ timeLabel: "--.--", isOpen: true });
  const [showHours, setShowHours] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [sessionOrderCount, setSessionOrderCount] = useState(0);
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);
  const [pickupAvailable, setPickupAvailable] = useState(true);

  // Promo carousel & countdowns (mock)
  const [activePromoIndex, setActivePromoIndex] = useState(0);
  const [flashSeconds, setFlashSeconds] = useState(FLASH_SALE_MOCK.initialCountdownSeconds);
  const [alertSeconds, setAlertSeconds] = useState(PRICE_ALERT_MOCK.countdownSeconds);

  // Live backend catalog states
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [isCategoryLoading, setIsCategoryLoading] = useState(true);
  const [categoryError, setCategoryError] = useState("");

  const [newProducts, setNewProducts] = useState<ApiProduct[]>([]);
  const [isNewLoading, setIsNewLoading] = useState(true);
  const [newError, setNewError] = useState("");

  const [popularProducts, setPopularProducts] = useState<ApiProduct[]>([]);
  const [isPopularLoading, setIsPopularLoading] = useState(true);
  const [popularError, setPopularError] = useState("");

  // Interactive modal & wishlist
  const [activeProduct, setActiveProduct] = useState<ApiProduct | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  const toggleWishlist = useCallback((id: string) => {
    setWishlistIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem("tokyogo_wishlist", JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const loadCustomerMetrics = useCallback(async () => {
    if (!isLoggedIn()) {
      setCartCount(0);
      setSessionOrderCount(0);
      setDeliveryAvailable(true);
      setPickupAvailable(true);
      return;
    }

    const [cartRes, txRes, methodsRes] = await Promise.allSettled([
      getCartCount(),
      getTransactionList({ currentPage: 1, pageSize: 1 }),
      getDeliveryMethods(),
    ]);

    if (cartRes.status === "fulfilled") {
      setCartCount(cartRes.value);
    }
    if (txRes.status === "fulfilled") {
      setSessionOrderCount(txRes.value.data?.total_items ?? 0);
    }
    if (methodsRes.status === "fulfilled" && methodsRes.value.length > 0) {
      const codes = new Set(methodsRes.value.map((m) => m.code));
      setPickupAvailable(codes.has("PICKUP"));
      setDeliveryAvailable(codes.has("LOCAL_DELIVERY") || codes.has("OUTSIDE_DELIVERY"));
    }
  }, []);

  const loadCatalog = useCallback(async (showSkeleton = false) => {
    if (showSkeleton) {
      setIsCategoryLoading(true);
      setIsNewLoading(true);
      setIsPopularLoading(true);
    }

    const [catResult, newResult, arrivalResult, hotResult, featuredResult] = await Promise.allSettled([
      getCategories(),
      getNewProducts(),
      getArrivalProducts(),
      getHotProducts(),
      getProducts(),
    ]);

    // Categories
    if (catResult.status === "fulfilled") {
      setCategories(catResult.value);
      setCategoryError("");
    } else {
      setCategoryError("Kategori belum dapat dimuat dari server.");
    }
    setIsCategoryLoading(false);

    // Produk Baru: /product/new -> fallback /product/arrival -> fallback /product
    const fallbackFeatured = featuredResult.status === "fulfilled" ? featuredResult.value : [];
    const fallbackArrivals = arrivalResult.status === "fulfilled" ? arrivalResult.value : [];

    if (newResult.status === "fulfilled" && newResult.value.length > 0) {
      setNewProducts(newResult.value);
      setNewError("");
    } else if (fallbackArrivals.length > 0) {
      setNewProducts(fallbackArrivals);
      setNewError("");
    } else if (fallbackFeatured.length > 0) {
      setNewProducts(fallbackFeatured);
      setNewError("");
    } else {
      setNewProducts([]);
      setNewError("Produk terbaru belum tersedia saat ini.");
    }
    setIsNewLoading(false);

    // Terpopuler: /product/hot -> fallback /product
    if (hotResult.status === "fulfilled" && hotResult.value.length > 0) {
      setPopularProducts(hotResult.value);
      setPopularError("");
    } else if (fallbackFeatured.length > 0) {
      setPopularProducts(fallbackFeatured);
      setPopularError("");
    } else {
      setPopularProducts([]);
      setPopularError("Produk terpopuler belum tersedia saat ini.");
    }
    setIsPopularLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const initTimer = setTimeout(() => {
      if (!active) return;
      setTimeMeta(getCurrentTimeMeta());
      try {
        const saved = localStorage.getItem("tokyogo_wishlist");
        if (saved) setWishlistIds(JSON.parse(saved) as string[]);
      } catch {
        // Ignore storage errors
      }
      void loadCatalog(false);
      void loadCustomerMetrics();
    }, 0);

    const tickTimer = setInterval(() => {
      setFlashSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setAlertSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setTimeMeta(getCurrentTimeMeta());
    }, 1000);

    return () => {
      active = false;
      clearTimeout(initTimer);
      clearInterval(tickTimer);
    };
  }, [loadCatalog, loadCustomerMetrics]);

  async function handleRefreshStore() {
    if (refreshing) return;
    setRefreshing(true);
    setTimeMeta(getCurrentTimeMeta());
    await Promise.all([loadCatalog(true), loadCustomerMetrics()]);
    setRefreshing(false);
    toast.success("Data toko diperbarui");
  }

  const activeBanner = PROMO_BANNERS_MOCK[activePromoIndex] || PROMO_BANNERS_MOCK[0];
  const flashCd = splitCountdown(flashSeconds);
  const alertCd = splitCountdown(alertSeconds);

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface font-stitch-body antialiased">
      <div className="min-h-screen max-w-[430px] md:max-w-[840px] lg:max-w-[1040px] mx-auto bg-light-surface flex flex-col pb-28">
        {/* Calm Announcement Ticker */}
        <div className="bg-stitch-secondary-container border-b border-sage-border px-page-margin py-gutter-sm flex items-center justify-between gap-gutter-md">
          <p className="font-stitch-body text-body-sm text-stitch-on-secondary-container truncate">
            {ANNOUNCEMENT_TICKER_MOCK}
          </p>
          <div className="hidden sm:flex items-center gap-gutter-sm shrink-0">
            {authedUser ? (
              <Link
                href="/profile"
                className="px-2.5 py-0.5 rounded-full bg-light-surface-card border border-sage-border font-stitch-label text-label-sm text-stitch-primary hover:bg-light-surface transition-colors duration-state-change ease-state-change"
              >
                {authedUser.name}
              </Link>
            ) : (
              <Link
                href="/login"
                className="px-2.5 py-0.5 rounded-full bg-stitch-primary text-stitch-on-primary font-stitch-label text-label-sm hover:bg-primary-hover transition-colors duration-state-change ease-state-change"
              >
                Masuk
              </Link>
            )}
          </div>
        </div>

        {/* Main Content */}
        <main className="flex flex-col gap-section px-page-margin pt-gutter-lg">
          {/* Top Hero Row: Store Status + Sakura Spring Promo Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-gutter-lg items-stretch">
            {/* Store Status Card */}
            <section aria-label="Status Toko" className="flex flex-col">
              <article
                data-component-id="card-elevated"
                data-component-type="card"
                data-component-variant="elevated"
                className="relative overflow-hidden bg-light-surface-card border border-light-outline-variant rounded-stitch-lg p-gutter-lg flex flex-col justify-between gap-gutter-md h-full"
              >
                {/* Subtle Sakura Petal Watermarks (Top-Right) */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 80"
                  className="pointer-events-none absolute top-0 right-0 w-28 h-20 text-sakura-soft opacity-70"
                >
                  <path fill="currentColor" d="M92 10c4 0 8 4 6 9-2 4-7 5-10 2-3-3-1-11 4-11Z" />
                  <path fill="currentColor" d="M108 24c3 2 5 6 2 10-3 3-8 2-9-2-1-4 3-10 7-8Z" />
                  <path fill="currentColor" d="M74 22c3 1 4 5 2 8-2 2-6 1-7-2-1-3 2-7 5-6Z" />
                  <path fill="currentColor" d="M100 44c2 2 2 6-1 8-2 2-6 0-6-3 0-3 4-7 7-5Z" />
                </svg>

                <div className="relative z-10 flex items-start justify-between gap-gutter-md">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-gutter-sm flex-wrap">
                      <span
                        data-component-id="badge-dot"
                        data-component-type="badge"
                        data-component-variant="dot"
                        role="status"
                        aria-label={timeMeta.isOpen ? "Toko sedang buka" : "Toko sedang tutup"}
                        className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                          timeMeta.isOpen ? "bg-stitch-primary" : "bg-vermilion"
                        }`}
                      />
                      <h1 className="font-stitch-headline text-headline-md text-light-on-surface">
                        {STORE_STATUS_MOCK.storeName}
                      </h1>
                      <span
                        className={`px-2 py-0.5 rounded-full border font-stitch-label text-label-sm ${
                          timeMeta.isOpen
                            ? "bg-stitch-secondary-container border-sage-border text-stitch-on-secondary-container"
                            : "bg-vermilion-soft border-vermilion/25 text-on-vermilion-soft"
                        }`}
                      >
                        {timeMeta.isOpen ? "BUKA" : "TUTUP"}
                      </span>
                    </div>
                    <p className="font-stitch-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {timeMeta.isOpen ? "Buka" : "Tutup"} • Tutup pukul {STORE_STATUS_MOCK.closeLabel} • Sekarang{" "}
                      {timeMeta.timeLabel}
                    </p>
                  </div>

                  <div className="flex items-center gap-gutter-sm shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={STORE_STATUS_MOCK.storefrontImage}
                      alt={STORE_STATUS_MOCK.storefrontAlt}
                      className="w-12 h-12 rounded-stitch-md object-cover border border-light-outline-variant"
                    />
                    <button
                      type="button"
                      onClick={handleRefreshStore}
                      disabled={refreshing}
                      aria-label="Muat ulang status toko"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface text-light-on-surface-variant border border-light-outline-variant hover:border-stitch-primary hover:text-stitch-primary transition-colors duration-state-change ease-state-change"
                    >
                      <span
                        className={`material-symbols-outlined text-[18px] ${
                          refreshing ? "animate-spin" : ""
                        }`}
                        aria-hidden="true"
                      >
                        refresh
                      </span>
                    </button>
                  </div>
                </div>

                {/* Store Fulfillment Chips */}
                <div className="relative z-10 grid grid-cols-3 gap-gutter-sm">
                  <div className="bg-light-surface border border-light-outline-variant rounded-stitch-md px-gutter-sm py-gutter-sm flex flex-col items-center text-center gap-0.5">
                    <div className="flex items-center gap-1 text-light-on-surface-variant">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        storefront
                      </span>
                      <span className="font-stitch-label text-label-sm">TOKO</span>
                    </div>
                    <span
                      className={`font-stitch-title text-title-sm ${
                        timeMeta.isOpen ? "text-stitch-primary" : "text-vermilion"
                      }`}
                    >
                      {timeMeta.isOpen ? "Buka" : "Tutup"}
                    </span>
                  </div>

                  <div className="bg-light-surface border border-light-outline-variant rounded-stitch-md px-gutter-sm py-gutter-sm flex flex-col items-center text-center gap-0.5">
                    <div className="flex items-center gap-1 text-light-on-surface-variant">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        local_shipping
                      </span>
                      <span className="font-stitch-label text-label-sm">ANTAR</span>
                    </div>
                    <span className="font-stitch-title text-title-sm text-stitch-primary">
                      {deliveryAvailable ? "Tersedia" : "Tutup"}
                    </span>
                  </div>

                  <div className="bg-light-surface border border-light-outline-variant rounded-stitch-md px-gutter-sm py-gutter-sm flex flex-col items-center text-center gap-0.5">
                    <div className="flex items-center gap-1 text-light-on-surface-variant">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        shopping_bag
                      </span>
                      <span className="font-stitch-label text-label-sm">AMBIL</span>
                    </div>
                    <span className="font-stitch-title text-title-sm text-stitch-primary">
                      {pickupAvailable ? "Tersedia" : "Tutup"}
                    </span>
                  </div>
                </div>

                {/* Session Summary & Hours Toggle */}
                <div className="relative z-10 flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between pt-gutter-xs border-t border-light-outline-variant gap-2">
                    <p className="font-stitch-body text-body-sm text-light-on-surface-variant tabular-nums">
                      Pesanan Anda:{" "}
                      <strong className="text-light-on-surface">{sessionOrderCount}</strong> • Keranjang:{" "}
                      <Link href="/cart" className="font-bold text-stitch-primary hover:underline">
                        {cartCount} item
                      </Link>
                    </p>
                    <button
                      type="button"
                      id="toggle-hours-btn"
                      onClick={() => setShowHours((prev) => !prev)}
                      aria-expanded={showHours}
                      className="inline-flex items-center gap-0.5 font-stitch-label text-label-md text-stitch-primary hover:text-primary-hover transition-colors duration-state-change ease-state-change shrink-0"
                    >
                      <span>Jam toko</span>
                      <span
                        className={`material-symbols-outlined text-[16px] transition-transform duration-state-change ${
                          showHours ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      >
                        expand_more
                      </span>
                    </button>
                  </div>

                  {showHours && (
                    <div
                      id="store-hours-panel"
                      className="bg-light-surface rounded-stitch-md p-gutter-sm border border-light-outline-variant"
                    >
                      <p className="font-stitch-body text-body-sm text-light-on-surface-variant">
                        {STORE_STATUS_MOCK.hoursDetail}
                      </p>
                    </div>
                  )}
                </div>
              </article>
            </section>

            {/* Minimalist Sakura Spring Promo Banner (Mock) */}
            <section aria-label="Promo Utama" className="flex flex-col justify-between gap-gutter-sm">
              <Link
                href={activeBanner.href}
                className="relative overflow-hidden bg-gradient-to-br from-sakura-soft via-light-surface-card to-light-surface-card border border-sakura-blush rounded-stitch-lg p-gutter-lg flex items-center justify-between gap-gutter-md flex-1 hover:border-vermilion/40 transition-colors duration-state-change ease-state-change"
              >
                {/* Delicate Falling Sakura Petals */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 80 60"
                  className="pointer-events-none absolute -top-1 -left-1 w-16 h-12 text-sakura-blush opacity-60"
                >
                  <path fill="currentColor" d="M18 12c4-2 9 1 9 6 0 4-5 7-9 5-4-2-4-9 0-11Z" />
                  <path fill="currentColor" d="M36 8c3-1 6 1 6 4 0 3-3 5-6 3-3-1-3-6 0-7Z" />
                  <path fill="currentColor" d="M12 32c3 0 6 3 4 6-2 3-6 2-7-1-1-3 0-5 3-5Z" />
                </svg>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 80 60"
                  className="pointer-events-none absolute bottom-0 right-0 w-16 h-12 text-sakura-blush opacity-50"
                >
                  <path fill="currentColor" d="M56 38c4-2 9 1 9 6 0 4-5 7-9 5-4-2-4-9 0-11Z" />
                  <path fill="currentColor" d="M40 46c3-1 6 2 5 5-1 3-5 4-7 1-2-2-1-5 2-6Z" />
                </svg>

                <div className="relative z-10 flex flex-col items-start gap-gutter-sm flex-1">
                  <div className="flex items-center gap-gutter-xs flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-light-surface-card border border-sakura-blush font-stitch-label text-label-sm text-on-sakura">
                      {activeBanner.badgeLeft}
                    </span>
                    <span className="px-2 py-0.5 rounded-stitch-sm bg-vermilion text-on-vermilion font-stitch-label text-label-sm">
                      {activeBanner.badgeRight}
                    </span>
                  </div>
                  <h2 className="font-stitch-headline text-display-lg-mobile text-light-on-surface text-balance">
                    {activeBanner.title}
                  </h2>
                  <p className="font-stitch-body text-body-sm text-on-sakura">
                    {activeBanner.subtitle}
                  </p>
                </div>

                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeBanner.imageUrl}
                  alt={activeBanner.imageAlt}
                  className="relative z-10 w-24 h-24 md:w-28 md:h-28 rounded-stitch-md object-cover border border-sakura-blush shrink-0"
                />
              </Link>

              {/* Carousel Indicators */}
              <div className="flex items-center justify-center gap-1.5">
                {PROMO_BANNERS_MOCK.map((banner, idx) => {
                  const isActive = idx === activePromoIndex;
                  return (
                    <button
                      key={banner.id}
                      type="button"
                      onClick={() => setActivePromoIndex(idx)}
                      aria-label={`Promo ${idx + 1}: ${banner.title}`}
                      className={`h-1.5 rounded-full transition-all duration-state-change ease-state-change ${
                        isActive ? "w-5 bg-stitch-primary" : "w-1.5 bg-sakura-blush hover:bg-stitch-primary/50"
                      }`}
                    />
                  );
                })}
              </div>
            </section>
          </div>

          {/* Flash Sale Section (MOCK) */}
          <section
            id="flash-sale"
            aria-label="Flash Sale"
            className="bg-light-surface-card border border-light-outline-variant rounded-stitch-lg overflow-hidden flex flex-col gap-gutter-md pb-gutter-lg"
          >
            {/* Flash Sale Sakura-to-White Header */}
            <div className="relative overflow-hidden bg-gradient-to-r from-sakura-soft via-light-surface-card to-light-surface-card border-b border-light-outline-variant px-gutter-lg pt-gutter-lg pb-gutter-md flex items-center justify-between gap-gutter-sm">
              <svg
                aria-hidden="true"
                viewBox="0 0 80 48"
                className="pointer-events-none absolute top-0 right-16 w-16 h-10 text-sakura-blush opacity-55"
              >
                <path fill="currentColor" d="M22 10c3-1 7 1 6 5-1 3-5 5-8 3-2-2-1-7 2-8Z" />
                <path fill="currentColor" d="M46 18c3 1 5 4 3 7-2 2-6 1-7-2-1-3 1-6 4-5Z" />
              </svg>

              <div className="relative z-10 flex items-center gap-gutter-sm">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-stitch-sm bg-vermilion text-on-vermilion font-stitch-headline text-label-md shrink-0">
                  特売
                </span>
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="material-symbols-outlined text-[18px] text-stitch-primary" aria-hidden="true">
                      bolt
                    </span>
                    <h2 className="font-stitch-headline text-headline-md text-light-on-surface">
                      FLASH SALE
                    </h2>
                    <span className="px-1.5 py-0.5 rounded-stitch-sm bg-vermilion-soft text-on-vermilion-soft font-stitch-label text-label-sm">
                      Mock
                    </span>
                  </div>
                  <p className="font-stitch-body text-body-sm text-on-sakura text-balance">
                    {FLASH_SALE_MOCK.subtitle}
                  </p>
                </div>
              </div>

              <Link
                href="/product/category"
                data-component-id="button-with-icon"
                className="relative z-10 inline-flex items-center gap-0.5 px-gutter-md py-gutter-xs rounded-full bg-light-surface-card text-stitch-primary border border-light-outline-variant hover:bg-stitch-secondary-container transition-colors duration-state-change ease-state-change shrink-0"
              >
                <span className="font-stitch-label text-label-md">Semua</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  chevron_right
                </span>
              </Link>
            </div>

            {/* Flash Sale Inner Body */}
            <div className="px-gutter-lg flex flex-col gap-gutter-md">
              {/* Countdown Bar */}
              <div className="bg-light-surface border border-light-outline-variant rounded-stitch-md px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <span className="font-stitch-label text-label-sm text-light-on-surface-variant uppercase">
                  Berakhir dalam
                </span>
                <div className="flex items-center gap-1.5 tabular-nums">
                  {[
                    { value: flashCd.days, unit: "HR" },
                    { value: flashCd.hours, unit: "JM" },
                    { value: flashCd.minutes, unit: "MN" },
                    { value: flashCd.seconds, unit: "DT" },
                  ].map((slot, idx) => (
                    <div key={slot.unit} className="flex items-center gap-1.5">
                      {idx > 0 && (
                        <span className="font-stitch-mono text-mono-sm text-light-on-surface-variant">:</span>
                      )}
                      <div className="flex flex-col items-center">
                        <span className="px-1.5 py-0.5 rounded-stitch-sm bg-stitch-primary text-stitch-on-primary font-stitch-mono text-mono-sm">
                          {slot.value}
                        </span>
                        <span className="font-stitch-label text-label-sm text-light-on-surface-variant">
                          {slot.unit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Flash Sale Product Grid (Mock) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
                {FLASH_SALE_MOCK.items.map((item) => {
                  const isWishlisted = wishlistIds.includes(item.id);
                  return (
                    <article
                      key={item.id}
                      data-component-id="card-action"
                      className="bg-light-surface-card border border-light-outline-variant rounded-stitch-lg p-gutter-md flex flex-col justify-between gap-gutter-sm h-full"
                    >
                      <div>
                        <div className="relative bg-light-surface rounded-stitch-md aspect-square overflow-hidden mb-gutter-sm">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.imageUrl}
                            alt={item.imageAlt}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = NO_IMAGE_SVG;
                            }}
                          />
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-stitch-sm bg-vermilion text-on-vermilion font-stitch-label text-label-sm tabular-nums">
                            -{item.discountPercent}%
                          </span>
                        </div>
                        <h3 className="font-stitch-title text-title-sm text-light-on-surface line-clamp-2 min-h-[36px]">
                          {item.name}
                        </h3>
                      </div>

                      <div className="flex flex-col gap-gutter-xs">
                        <div>
                          <div className="flex items-baseline gap-1 flex-wrap">
                            <span className="font-stitch-title text-title-md font-bold text-light-on-surface tabular-nums">
                              {formatRupiah(item.retailPrice)}
                            </span>
                            <span className="font-stitch-body text-body-sm text-light-on-surface-variant">
                              / {item.retailUnit}
                            </span>
                          </div>
                          <span className="font-stitch-body text-body-sm text-light-on-surface-variant line-through tabular-nums">
                            {formatRupiah(item.retailOriginalPrice)}
                          </span>
                        </div>

                        <div className="bg-stitch-secondary-container border border-sage-border rounded-stitch px-gutter-sm py-1.5">
                          <span className="block font-stitch-label text-label-sm text-stitch-on-secondary-container uppercase">
                            GROSIR
                          </span>
                          <span className="block font-stitch-title text-title-sm font-bold text-stitch-on-secondary-container tabular-nums">
                            {formatRupiah(item.wholesalePrice)}{" "}
                            <span className="font-normal text-body-sm">/ {item.wholesaleUnit}</span>
                          </span>
                        </div>

                        <div className="pt-1">
                          <div className="flex items-center justify-between text-light-on-surface-variant mb-1">
                            <span className="font-stitch-body text-body-sm">Terjual {item.soldPercent}%</span>
                            <span className="font-stitch-body text-body-sm tabular-nums">
                              Sisa {item.remainingStock}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-light-surface-subtle overflow-hidden">
                            <div
                              className="h-full bg-stitch-primary rounded-full"
                              style={{ width: `${Math.max(8, item.soldPercent)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <footer className="flex items-center justify-between pt-gutter-xs">
                        <button
                          type="button"
                          onClick={() => toggleWishlist(item.id)}
                          aria-label={`Simpan ${item.name} ke favorit`}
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
                          onClick={() =>
                            toast.info("Flash Sale masih memakai data mock. Pilih produk di katalog untuk checkout.")
                          }
                          aria-label={`Tambah ${item.name} ke keranjang`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover transition-colors duration-state-change ease-state-change"
                        >
                          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                            add
                          </span>
                        </button>
                      </footer>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Semua Kategori Section (LIVE Backend) */}
          <section aria-label="Semua Kategori" className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between pb-gutter-sm border-b border-light-outline-variant">
              <div className="flex items-center gap-gutter-sm">
                <span
                  data-component-id="badge-hanko"
                  role="status"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-stitch-sm bg-vermilion text-on-vermilion font-stitch-headline text-label-md shrink-0"
                >
                  商品
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-stitch-headline text-headline-md text-light-on-surface">
                      Semua Kategori
                    </h2>
                    <SakuraClusterIcon />
                  </div>
                  <p className="font-stitch-body text-body-sm text-light-on-surface-variant">※ カテゴリ</p>
                </div>
              </div>

              <Link
                href="/product/category"
                data-component-id="button-with-icon"
                className="inline-flex items-center gap-0.5 px-gutter-md py-gutter-xs rounded-full bg-light-surface-card text-stitch-primary border border-light-outline-variant hover:bg-stitch-secondary-container transition-colors duration-state-change ease-state-change"
              >
                <span className="font-stitch-label text-label-md">Cek</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  chevron_right
                </span>
              </Link>
            </div>

            {isCategoryLoading ? (
              <div className="grid grid-cols-5 md:grid-cols-5 lg:grid-cols-10 gap-x-gutter-sm gap-y-gutter-md">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div key={idx} className="flex flex-col items-center gap-1.5">
                    <div className="w-12 h-12 rounded-stitch-md bg-light-surface-subtle animate-pulse" />
                    <div className="w-12 h-3 rounded bg-light-surface-subtle animate-pulse" />
                  </div>
                ))}
              </div>
            ) : categoryError ? (
              <div className="rounded-stitch-md border border-vermilion/25 bg-vermilion-soft px-4 py-3 text-body-sm text-on-vermilion-soft flex items-center justify-between gap-2">
                <span>{categoryError}</span>
                <button
                  type="button"
                  onClick={() => void loadCatalog(true)}
                  className="font-stitch-label text-label-md underline shrink-0"
                >
                  Coba lagi
                </button>
              </div>
            ) : categories.length === 0 ? (
              <div className="rounded-stitch-md border border-light-outline-variant bg-light-surface-card px-4 py-4 text-body-sm text-light-on-surface-variant">
                Belum ada kategori tersedia.
              </div>
            ) : (
              <div className="grid grid-cols-5 md:grid-cols-5 lg:grid-cols-9 gap-x-gutter-sm gap-y-gutter-md">
                {categories.slice(0, 10).map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/product/category?categoryId=${cat.id}`}
                    className="flex flex-col items-center gap-1.5 text-center group"
                  >
                    <div className="w-12 h-12 rounded-stitch-md bg-stitch-secondary-container border border-sage-border flex items-center justify-center text-stitch-primary group-hover:bg-stitch-primary group-hover:text-stitch-on-primary transition-colors duration-state-change ease-state-change">
                      <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                        {getCategoryIcon(cat.categoryName)}
                      </span>
                    </div>
                    <span className="font-stitch-body text-body-sm text-light-on-surface leading-tight line-clamp-2">
                      {cat.categoryName}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Produk Baru! Section (LIVE Backend) */}
          <section aria-label="Produk Baru" className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between pb-gutter-sm border-b border-light-outline-variant">
              <div className="flex items-center gap-gutter-sm">
                <span
                  data-component-id="badge-hanko-new"
                  role="status"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-stitch-sm bg-vermilion text-on-vermilion font-stitch-headline text-label-md shrink-0"
                >
                  新着
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-stitch-headline text-headline-md text-light-on-surface">
                      Produk Baru!
                    </h2>
                    <SakuraClusterIcon />
                  </div>
                  <p className="font-stitch-body text-body-sm text-light-on-surface-variant">
                    ※ ニューアライバル
                  </p>
                </div>
              </div>

              <Link
                href="/product/category"
                data-component-id="button-with-icon"
                className="inline-flex items-center gap-0.5 px-gutter-md py-gutter-xs rounded-full bg-light-surface-card text-stitch-primary border border-light-outline-variant hover:bg-stitch-secondary-container transition-colors duration-state-change ease-state-change"
              >
                <span className="font-stitch-label text-label-md">Semua</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  chevron_right
                </span>
              </Link>
            </div>

            {isNewLoading ? (
              <div className="flex gap-gutter-md overflow-x-auto no-scrollbar pb-1 md:grid md:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="w-[172px] shrink-0 md:w-auto bg-light-surface-card border border-light-outline-variant rounded-stitch-lg p-gutter-md"
                  >
                    <div className="aspect-square rounded-stitch-md bg-light-surface-subtle animate-pulse mb-gutter-sm" />
                    <div className="h-4 w-3/4 rounded bg-light-surface-subtle animate-pulse mb-2" />
                    <div className="h-10 rounded-stitch bg-light-surface-subtle animate-pulse" />
                  </div>
                ))}
              </div>
            ) : newError ? (
              <div className="rounded-stitch-md border border-vermilion/25 bg-vermilion-soft px-4 py-3 text-body-sm text-on-vermilion-soft">
                {newError}
              </div>
            ) : (
              <div className="flex gap-gutter-md overflow-x-auto no-scrollbar pb-1 md:grid md:grid-cols-3 lg:grid-cols-4 md:overflow-visible">
                {newProducts.slice(0, 8).map((product) => {
                  const pid = product.productId || product.id || product.productName;
                  return (
                    <StorefrontProductCard
                      key={`new-${pid}`}
                      product={product}
                      badgeLabel="Baru"
                      isWishlisted={wishlistIds.includes(pid)}
                      onToggleWishlist={toggleWishlist}
                      onQuickAdd={setActiveProduct}
                    />
                  );
                })}
              </div>
            )}
          </section>

          {/* Info Perubahan Harga Section (MOCK) */}
          <section aria-label="Info Perubahan Harga" className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between pb-gutter-sm border-b border-light-outline-variant">
              <div className="flex items-center gap-gutter-sm">
                <span
                  data-component-id="badge-hanko"
                  role="status"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-stitch-sm bg-vermilion text-on-vermilion font-stitch-headline text-label-md shrink-0"
                >
                  価格
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-stitch-headline text-headline-md text-light-on-surface">
                      Info Perubahan Harga
                    </h2>
                    <SakuraClusterIcon />
                  </div>
                  <p className="font-stitch-body text-body-sm text-light-on-surface-variant">※ かかく</p>
                </div>
              </div>
            </div>

            <article
              data-component-id="card-elevated"
              className="bg-light-surface-card border border-light-outline-variant rounded-stitch-lg p-gutter-lg flex flex-col gap-gutter-sm"
            >
              <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
                <div className="flex items-center gap-gutter-sm">
                  <span className="px-2 py-0.5 rounded-stitch-sm bg-vermilion text-on-vermilion font-stitch-label text-label-sm">
                    {PRICE_ALERT_MOCK.badgeText}
                  </span>
                  <span className="font-stitch-body text-body-sm text-light-on-surface-variant">
                    {PRICE_ALERT_MOCK.validUntilLabel}
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded-stitch-sm bg-vermilion-soft text-on-vermilion-soft font-stitch-label text-label-sm">
                  Mock
                </span>
              </div>

              <h3 className="font-stitch-title text-title-md text-light-on-surface">
                {PRICE_ALERT_MOCK.productName}
              </h3>

              <div className="flex items-center gap-gutter-sm flex-wrap">
                <span className="font-stitch-title text-headline-md font-bold text-stitch-primary tabular-nums">
                  {formatRupiah(PRICE_ALERT_MOCK.promoPrice)}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-stitch-secondary-container border border-sage-border font-stitch-label text-label-sm text-stitch-on-secondary-container">
                  {PRICE_ALERT_MOCK.promoTag}
                </span>
                <span className="font-stitch-body text-body-sm text-light-on-surface-variant line-through tabular-nums">
                  {formatRupiah(PRICE_ALERT_MOCK.normalPrice)}
                </span>
                <span className="px-2 py-0.5 rounded-stitch-sm bg-vermilion-soft font-stitch-label text-label-sm text-on-vermilion-soft">
                  {PRICE_ALERT_MOCK.trendNote}
                </span>
              </div>

              <div className="flex items-center gap-gutter-sm pt-1 tabular-nums flex-wrap">
                <span className="font-stitch-body text-body-sm text-light-on-surface-variant">
                  Berakhir dalam
                </span>
                <div className="flex items-center gap-1">
                  <span className="px-1.5 py-0.5 rounded-stitch-sm bg-stitch-primary text-stitch-on-primary font-stitch-mono text-mono-sm">
                    {alertCd.days}H
                  </span>
                  <span className="px-1.5 py-0.5 rounded-stitch-sm bg-stitch-primary text-stitch-on-primary font-stitch-mono text-mono-sm">
                    {alertCd.hours}J
                  </span>
                  <span className="px-1.5 py-0.5 rounded-stitch-sm bg-stitch-primary text-stitch-on-primary font-stitch-mono text-mono-sm">
                    {alertCd.minutes}M
                  </span>
                  <span className="px-1.5 py-0.5 rounded-stitch-sm bg-stitch-primary text-stitch-on-primary font-stitch-mono text-mono-sm">
                    {alertCd.seconds}D
                  </span>
                </div>
              </div>

              <p className="font-stitch-body text-body-sm text-light-on-surface-variant pt-1 border-t border-light-outline-variant">
                {PRICE_ALERT_MOCK.quotaNotePrefix}{" "}
                <strong className="text-light-on-surface">{PRICE_ALERT_MOCK.remainingQuota}</strong>
              </p>
            </article>
          </section>

          {/* Terpopuler Section (LIVE Backend) */}
          <section aria-label="Terpopuler" className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between pb-gutter-sm border-b border-light-outline-variant">
              <div className="flex items-center gap-gutter-sm">
                <span
                  data-component-id="badge-hanko"
                  role="status"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-stitch-sm bg-vermilion text-on-vermilion font-stitch-headline text-label-md shrink-0"
                >
                  人気
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-stitch-headline text-headline-md text-light-on-surface">
                      Terpopuler
                    </h2>
                    <SakuraClusterIcon />
                  </div>
                  <p className="font-stitch-body text-body-sm text-light-on-surface-variant">※ にんき</p>
                </div>
              </div>

              <Link
                href="/product/category"
                data-component-id="button-with-icon"
                className="inline-flex items-center gap-0.5 px-gutter-md py-gutter-xs rounded-full bg-light-surface-card text-stitch-primary border border-light-outline-variant hover:bg-stitch-secondary-container transition-colors duration-state-change ease-state-change"
              >
                <span className="font-stitch-label text-label-md">Semua</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  chevron_right
                </span>
              </Link>
            </div>

            {isPopularLoading ? (
              <div className="flex gap-gutter-md overflow-x-auto no-scrollbar pb-1 md:grid md:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="w-[172px] shrink-0 md:w-auto bg-light-surface-card border border-light-outline-variant rounded-stitch-lg p-gutter-md"
                  >
                    <div className="aspect-square rounded-stitch-md bg-light-surface-subtle animate-pulse mb-gutter-sm" />
                    <div className="h-4 w-3/4 rounded bg-light-surface-subtle animate-pulse mb-2" />
                    <div className="h-10 rounded-stitch bg-light-surface-subtle animate-pulse" />
                  </div>
                ))}
              </div>
            ) : popularError ? (
              <div className="rounded-stitch-md border border-vermilion/25 bg-vermilion-soft px-4 py-3 text-body-sm text-on-vermilion-soft">
                {popularError}
              </div>
            ) : (
              <div className="flex gap-gutter-md overflow-x-auto no-scrollbar pb-1 md:grid md:grid-cols-3 lg:grid-cols-4 md:overflow-visible">
                {popularProducts.slice(0, 8).map((product) => {
                  const pid = product.productId || product.id || product.productName;
                  return (
                    <StorefrontProductCard
                      key={`hot-${pid}`}
                      product={product}
                      badgeLabel="Terlaris"
                      isWishlisted={wishlistIds.includes(pid)}
                      onToggleWishlist={toggleWishlist}
                      onQuickAdd={setActiveProduct}
                    />
                  );
                })}
              </div>
            )}
          </section>
        </main>

        {/* Cohesive Floating Bottom Navigation Bar */}
        <FloatingBottomNav cartCount={cartCount} activeTab="home" />
      </div>

      {/* Quick Add-to-Cart Modal */}
      {activeProduct && (
        <AddToCartModal
          product={activeProduct}
          onClose={() => setActiveProduct(null)}
          onAdded={loadCustomerMetrics}
        />
      )}
    </div>
  );
}
