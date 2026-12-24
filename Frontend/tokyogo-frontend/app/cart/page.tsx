"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  AuthRequiredError,
  CartListItem,
  getCartList,
  removeFromCart,
  updateCartItem,
} from "../../services/cartservice";
import { UserAddress, getUserAddressList } from "../../services/authService";
import { getProducts } from "../../services/productService";
import { normalizeUnit } from "../../services/config";
import {
  DeliveryMethod,
  DeliveryMethodOption,
  TransactionResponse,
  checkoutTransaction,
  getDeliveryMethods,
} from "../../services/transactionService";
import {
  CART_VOUCHERS_MOCK,
  MockVoucher,
  findMockVoucher,
} from "../../services/cartMocks";
import { useAuth } from "../../hooks/useAuth";
import { ApiProduct } from "../../types/api";
import LoginPromptModal from "../components/LoginPromptModal";
import { formatRupiah } from "../components/home/homeHelpers";
import AddressDropdown from "./components/AddressDropdown";
import CartItemCard from "./components/CartItemCard";
import {
  CheckoutConfirmationModal,
  CheckoutReviewModal,
} from "./components/CartCheckoutModals";

const emptySubscribe = () => () => {};

const DEFAULT_DELIVERY_METHODS: DeliveryMethodOption[] = [
  {
    code: "PICKUP",
    label: "Ambil di Toko",
    description: "Pickup • Ambil langsung di toko",
    requiresAddress: false,
  },
  {
    code: "LOCAL_DELIVERY",
    label: "Antar Sekitar Guntung",
    description: "Delivery • Sekitar Guntung",
    requiresAddress: true,
  },
  {
    code: "OUTSIDE_DELIVERY",
    label: "Antar Luar Guntung",
    description: "Delivery • Luar Guntung",
    requiresAddress: true,
  },
];

export default function CartPage() {
  const router = useRouter();
  const { user } = useAuth();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const authedUser = mounted ? user : null;

  // Live cart & catalog lookup
  const [items, setItems] = useState<CartListItem[]>([]);
  const [grandTotal, setGrandTotal] = useState(0);
  const [catalogProducts, setCatalogProducts] = useState<ApiProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState<Record<string, boolean>>({});
  const [removing, setRemoving] = useState<Record<string, boolean>>({});

  // Live delivery & address
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<UserAddress | null>(null);
  const [addressLoading, setAddressLoading] = useState(false);
  const [deliveryMethods, setDeliveryMethods] =
    useState<DeliveryMethodOption[]>(DEFAULT_DELIVERY_METHODS);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("PICKUP");

  // Mock voucher preview
  const [voucherInput, setVoucherInput] = useState("");
  const [activeVoucher, setActiveVoucher] = useState<MockVoucher | null>(null);

  // Modals
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [showCheckoutReview, setShowCheckoutReview] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutResult, setCheckoutResult] = useState<TransactionResponse | null>(null);

  const selectedDelivery =
    deliveryMethods.find((option) => option.code === deliveryMethod) ??
    DEFAULT_DELIVERY_METHODS[0];

  const loadCart = useCallback(async (showSpinner = false) => {
    if (showSpinner) {
      setLoading(true);
    }
    setError("");
    try {
      const res = await getCartList();
      if (res.data) {
        setItems(res.data.itemList || []);
        setGrandTotal(res.data.grandTotal || 0);
      } else {
        setItems([]);
        setGrandTotal(0);
      }
    } catch (e) {
      console.error("Failed to load cart:", e);
      setError("Keranjang belum dapat dimuat. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      void loadCart(false);

      void getProducts()
        .then((list) => {
          if (active) setCatalogProducts(list);
        })
        .catch(() => {
          // Optional conversion enrichment only
        });

      const token = localStorage.getItem("token");
      if (!token) return;

      setAddressLoading(true);
      void getUserAddressList()
        .then((list) => {
          if (!active) return;
          setAddresses(list);
          if (list.length > 0) {
            const def = list.find((a) => a.isDefaultShipping);
            setSelectedAddress(def || list[0]);
          }
        })
        .catch((e) => {
          console.error("Failed to load addresses:", e);
        })
        .finally(() => {
          if (active) setAddressLoading(false);
        });

      void getDeliveryMethods()
        .then((list) => {
          if (active && list.length > 0) {
            setDeliveryMethods(list);
          }
        })
        .catch(() => {
          // Keep DEFAULT_DELIVERY_METHODS if delivery-methods fetch is unavailable
        });
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [loadCart]);

  const convertQuantityMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const prod of catalogProducts) {
      const pid = prod.productId || prod.id;
      if (!pid || !prod.unitList) continue;
      for (const u of prod.unitList) {
        map.set(`${pid}:${normalizeUnit(u.unit)}`, u.convertQuantity);
      }
    }
    return map;
  }, [catalogProducts]);

  async function handleQuantityChange(item: CartListItem, delta: number) {
    const newQty = item.quantity + delta;
    const key = `${item.productId}-${item.productUnit}`;

    if (newQty <= 0) {
      toast.info(`Minimal pembelian 1 ${normalizeUnit(item.productUnit)}`);
      return;
    }

    setUpdating((prev) => ({ ...prev, [key]: true }));
    try {
      await updateCartItem(item.productId, item.cartDetailId, newQty);
      await loadCart(false);
    } catch (e) {
      if (e instanceof AuthRequiredError) {
        setShowLoginPrompt(true);
        return;
      }
      console.error("Failed to update quantity:", e);
      toast.error(e instanceof Error ? e.message : "Gagal memperbarui jumlah");
    } finally {
      setUpdating((prev) => ({ ...prev, [key]: false }));
    }
  }

  async function handleRemove(item: CartListItem) {
    const key = `${item.productId}-${item.productUnit}`;
    setRemoving((prev) => ({ ...prev, [key]: true }));
    try {
      await removeFromCart(item.cartDetailId);
      toast.success("Produk dihapus dari keranjang");
      await loadCart(false);
    } catch (e) {
      if (e instanceof AuthRequiredError) {
        setShowLoginPrompt(true);
        return;
      }
      console.error("Failed to remove item:", e);
      toast.error(e instanceof Error ? e.message : "Gagal menghapus produk");
    } finally {
      setRemoving((prev) => ({ ...prev, [key]: false }));
    }
  }

  function applyVoucherCode(codeRaw: string) {
    const trimmed = codeRaw.trim().toUpperCase();
    if (!trimmed) {
      setActiveVoucher(null);
      return;
    }

    const found = findMockVoucher(trimmed);
    if (found) {
      setActiveVoucher(found);
      setVoucherInput(found.code);
      toast.success(`Voucher mock ${found.code} dipasang`);
    } else {
      toast.error("Kode voucher tidak ditemukan (coba GO10 atau HEMAT20)");
    }
  }

  function handleToggleVoucherPill(voucher: MockVoucher) {
    if (activeVoucher?.code === voucher.code) {
      setActiveVoucher(null);
      setVoucherInput("");
      toast.info("Voucher dilepas");
    } else {
      setActiveVoucher(voucher);
      setVoucherInput(voucher.code);
      toast.success(`Voucher mock ${voucher.code} dipasang`);
    }
  }

  function openCheckoutReview() {
    if (!authedUser) {
      setShowLoginPrompt(true);
      return;
    }
    if (items.length === 0) return;
    if (selectedDelivery.requiresAddress && !selectedAddress) {
      toast.error("Pilih alamat pengiriman terlebih dahulu.");
      return;
    }
    setShowCheckoutReview(true);
  }

  async function handleConfirmCheckout() {
    if (selectedDelivery.requiresAddress && !selectedAddress) return;
    setCheckoutLoading(true);
    try {
      const result = await checkoutTransaction(
        selectedDelivery.requiresAddress ? selectedAddress?.addressId ?? null : null,
        selectedDelivery.code,
      );
      setShowCheckoutReview(false);
      setCheckoutResult(result);
      toast.success(result.message || "Pesanan berhasil dibuat!");
    } catch (e) {
      if (e instanceof Error && e.message === "AUTH_REQUIRED") {
        setShowLoginPrompt(true);
        return;
      }
      console.error("Checkout failed:", e);
      toast.error(e instanceof Error ? e.message : "Checkout gagal. Silakan coba lagi.");
    } finally {
      setCheckoutLoading(false);
    }
  }

  const totalUnitsCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const computedItemsTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const serverSubtotal = computedItemsTotal > 0 ? computedItemsTotal : grandTotal;
  const mockVoucherDiscount = activeVoucher
    ? Math.round(serverSubtotal * activeVoucher.rate)
    : 0;
  const previewFinalTotal = Math.max(0, serverSubtotal - mockVoucherDiscount);

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface font-stitch-body antialiased">
      <div className="min-h-screen max-w-[430px] md:max-w-[840px] lg:max-w-[1040px] mx-auto bg-light-surface flex flex-col pb-32 lg:pb-16">
        {/* 1. Sticky Top Navigation */}
        <header className="sticky top-0 z-30 bg-light-surface-card border-b border-light-outline-variant px-page-margin py-gutter-sm flex items-center justify-between gap-gutter-sm">
          <Link
            href="/"
            aria-label="Kembali belanja ke katalog"
            className="min-h-[44px] px-gutter-md rounded-full bg-light-surface text-light-on-surface border border-light-outline-variant hover:border-stitch-primary hover:text-stitch-primary inline-flex items-center gap-1.5 transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span className="font-stitch-label text-label-md">Belanja Lagi</span>
          </Link>

          <div className="flex items-center gap-gutter-sm">
            <span className="px-gutter-md py-1.5 rounded-full bg-stitch-secondary-container border border-sage-border text-stitch-on-secondary-container font-stitch-label text-label-md tabular-nums">
              {items.length} Item{totalUnitsCount > items.length ? ` (${totalUnitsCount} unit)` : ""}
            </span>

            <Link
              href={authedUser ? "/profile" : "/login"}
              className="min-h-[36px] px-gutter-md rounded-full bg-light-surface border border-light-outline-variant hover:border-stitch-primary font-stitch-label text-label-sm text-light-on-surface inline-flex items-center gap-1 transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[16px] text-stitch-primary" aria-hidden="true">
                person
              </span>
              <span className="hidden sm:inline">
                {authedUser ? authedUser.name : "Masuk"}
              </span>
            </Link>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-page-margin pt-gutter-lg pb-gutter-xl flex flex-col gap-gutter-lg">
          {/* Refined Japanese Header */}
          <div className="flex items-center gap-gutter-md">
            <div
              className="w-9 h-9 rounded-stitch-sm bg-vermilion text-on-vermilion flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <span className="font-stitch-headline text-title-md">籠</span>
            </div>
            <div className="flex flex-col">
              <h1 className="font-stitch-headline text-headline-lg text-light-on-surface text-balance">
                Keranjang Belanja
              </h1>
              <span className="font-stitch-body text-body-sm text-light-on-surface-variant">
                ※ カート
              </span>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col gap-gutter-md">
              {Array.from({ length: 2 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-light-surface-card border border-light-outline-variant rounded-stitch-md p-gutter-lg flex flex-col gap-gutter-md animate-pulse"
                >
                  <div className="flex items-center gap-gutter-md">
                    <div className="w-16 h-16 rounded-stitch-sm bg-light-surface-subtle shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-3/4 rounded bg-light-surface-subtle" />
                      <div className="h-3 w-1/3 rounded bg-light-surface-subtle" />
                    </div>
                  </div>
                  <div className="h-10 rounded-stitch-md bg-light-surface-subtle" />
                </div>
              ))}
            </div>
          ) : error ? (
            <section className="bg-light-surface-card border border-vermilion/25 rounded-stitch-md p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
              <div className="w-12 h-12 rounded-full bg-vermilion-soft text-vermilion flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  error_outline
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-stitch-title text-title-md text-light-on-surface">{error}</h2>
                <p className="font-stitch-body text-body-sm text-light-on-surface-variant">
                  Pastikan layanan cart-services berjalan lalu coba muat ulang.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadCart(true)}
                className="min-h-[44px] px-gutter-lg rounded-full bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover font-stitch-label text-label-md transition-colors duration-state-change ease-state-change"
              >
                Muat Ulang
              </button>
            </section>
          ) : items.length === 0 ? (
            <section className="bg-light-surface-card border border-light-outline-variant rounded-stitch-md p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
              <div className="w-12 h-12 rounded-full bg-stitch-secondary-container text-stitch-on-secondary-container flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  shopping_basket
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs max-w-sm">
                <h2 className="font-stitch-title text-title-md text-light-on-surface">
                  Keranjang Belanja Kosong
                </h2>
                <p className="font-stitch-body text-body-sm text-light-on-surface-variant text-pretty">
                  Yuk pilih kebutuhan warung atau belanja harian Anda di katalog Tokyo GO!.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
                <Link
                  href="/"
                  className="min-h-[44px] px-gutter-lg rounded-full bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover font-stitch-label text-label-md inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
                >
                  Belanja Sekarang
                </Link>
                {!authedUser && (
                  <Link
                    href="/login"
                    className="min-h-[44px] px-gutter-lg rounded-full bg-light-surface border border-light-outline-variant text-light-on-surface hover:border-stitch-primary font-stitch-label text-label-md inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
                  >
                    Masuk Akun
                  </Link>
                )}
              </div>
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-gutter-lg items-start">
              {/* Left Column: Cart Item Cards */}
              <section aria-label="Daftar produk di keranjang" className="flex flex-col gap-gutter-md">
                {!authedUser && (
                  <div className="rounded-stitch-md border border-sage-border bg-stitch-secondary-container p-gutter-md flex items-center justify-between gap-gutter-md">
                    <div>
                      <p className="font-stitch-title text-title-sm text-light-on-surface">
                        Masuk untuk menyelesaikan pesanan
                      </p>
                      <p className="font-stitch-body text-body-sm text-stitch-on-secondary-container mt-0.5">
                        Login terlebih dahulu sebelum checkout.
                      </p>
                    </div>
                    <Link
                      href="/login"
                      className="shrink-0 min-h-[38px] px-gutter-md rounded-full bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover font-stitch-label text-label-sm inline-flex items-center"
                    >
                      Masuk
                    </Link>
                  </div>
                )}

                {items.map((item) => {
                  const key = `${item.productId}-${item.productUnit}`;
                  const normUnit = normalizeUnit(item.productUnit);
                  const convertQty = convertQuantityMap.get(`${item.productId}:${normUnit}`) ?? null;
                  return (
                    <CartItemCard
                      key={item.cartDetailId || key}
                      item={item}
                      convertQuantity={convertQty}
                      isUpdating={Boolean(updating[key])}
                      isRemoving={Boolean(removing[key])}
                      onQuantityChange={handleQuantityChange}
                      onRemove={handleRemove}
                    />
                  );
                })}
              </section>

              {/* Right Column: Voucher (Mock) + Delivery (Live) + Summary */}
              <div className="flex flex-col gap-gutter-lg">
                {/* 3. Voucher Card (Mock Preview) */}
                <section
                  aria-label="Voucher belanja"
                  className="bg-light-surface-card border border-light-outline-variant rounded-stitch-md p-gutter-lg flex flex-col gap-gutter-md"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <div
                        className="w-8 h-8 rounded-stitch-sm bg-sakura-soft text-on-sakura flex items-center justify-center shrink-0"
                        aria-hidden="true"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          confirmation_number
                        </span>
                      </div>
                      <h2 className="font-stitch-title text-title-md text-light-on-surface">
                        Kode Voucher
                      </h2>
                      <span className="px-1.5 py-0.5 rounded-stitch-sm bg-vermilion-soft text-on-vermilion-soft font-stitch-label text-label-sm">
                        Mock
                      </span>
                    </div>

                    {activeVoucher && (
                      <span className="px-gutter-sm py-1 rounded-full bg-stitch-secondary-container border border-sage-border text-stitch-on-secondary-container font-stitch-label text-label-sm">
                        {activeVoucher.code} Aktif
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-gutter-sm">
                    <input
                      type="text"
                      value={voucherInput}
                      onChange={(e) => setVoucherInput(e.target.value)}
                      placeholder="Masukkan kode voucher"
                      aria-label="Masukkan kode voucher"
                      className="flex-1 min-h-[44px] px-gutter-md rounded-stitch-md bg-light-surface border border-light-outline-variant font-stitch-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-stitch-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => applyVoucherCode(voucherInput)}
                      className="min-h-[44px] px-gutter-lg rounded-stitch-md bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover font-stitch-label text-label-lg shrink-0 transition-colors duration-state-change ease-state-change"
                    >
                      Pakai
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-gutter-sm">
                    {CART_VOUCHERS_MOCK.map((voucher) => {
                      const isSelected = activeVoucher?.code === voucher.code;
                      return (
                        <button
                          key={voucher.code}
                          type="button"
                          onClick={() => handleToggleVoucherPill(voucher)}
                          className={`min-h-[44px] px-gutter-sm py-gutter-xs rounded-stitch-md border font-stitch-label text-label-sm text-center transition-colors duration-state-change ease-state-change ${
                            isSelected
                              ? "bg-stitch-secondary-container border-stitch-primary text-stitch-on-secondary-container"
                              : "bg-light-surface border-sage-border text-stitch-on-secondary-container hover:bg-stitch-secondary-container"
                          }`}
                        >
                          {voucher.label}
                        </button>
                      );
                    })}
                  </div>

                  {activeVoucher && (
                    <p className="font-stitch-body text-body-sm text-light-on-surface-variant">
                      Simulasi voucher UI (mock) — nominal checkout di server tetap memakai harga barang terverifikasi.
                    </p>
                  )}
                </section>

                {/* Delivery Method & Address (LIVE Backend) */}
                <section
                  aria-label="Metode pengiriman dan alamat"
                  className="bg-light-surface-card border border-light-outline-variant rounded-stitch-md p-gutter-lg flex flex-col gap-gutter-md"
                >
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-[18px] text-stitch-primary" aria-hidden="true">
                      local_shipping
                    </span>
                    <h2 className="font-stitch-title text-title-md text-light-on-surface">
                      Metode Pengiriman
                    </h2>
                  </div>

                  <div className="flex flex-col gap-gutter-sm" role="radiogroup" aria-label="Metode Pengiriman">
                    {deliveryMethods.map((option) => {
                      const active = option.code === deliveryMethod;
                      return (
                        <button
                          key={option.code}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setDeliveryMethod(option.code)}
                          className={`flex w-full items-center justify-between gap-gutter-md rounded-stitch-md border px-gutter-md py-gutter-sm text-left transition-colors duration-state-change ease-state-change ${
                            active
                              ? "border-stitch-primary bg-stitch-secondary-container"
                              : "border-light-outline-variant bg-light-surface hover:border-sage-border"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-stitch-title text-title-sm text-light-on-surface">
                              {option.label}
                            </p>
                            <p className="mt-0.5 font-stitch-body text-body-sm text-light-on-surface-variant">
                              {option.description}
                            </p>
                          </div>
                          <span
                            className="material-symbols-outlined text-[20px] shrink-0 text-stitch-primary"
                            style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}
                            aria-hidden="true"
                          >
                            {active ? "radio_button_checked" : "radio_button_unchecked"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <p className="mb-gutter-sm font-stitch-label text-label-sm uppercase text-light-on-surface-variant">
                      {selectedDelivery.requiresAddress ? "Alamat Tujuan" : "Lokasi Pengambilan"}
                    </p>
                    {!selectedDelivery.requiresAddress ? (
                      <div className="flex items-start gap-gutter-md rounded-stitch-md border border-light-outline-variant bg-light-surface p-gutter-md">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stitch-secondary-container border border-sage-border text-stitch-primary">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            storefront
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-stitch-title text-title-sm text-light-on-surface">
                            Toko Tokyo GO!
                          </p>
                          <p className="mt-0.5 font-stitch-body text-body-sm text-light-on-surface-variant">
                            Jl. Yos Sudarso Pelantar 1, Sei Guntung
                          </p>
                        </div>
                      </div>
                    ) : addressLoading ? (
                      <div className="h-16 rounded-stitch-md bg-light-surface-subtle animate-pulse" />
                    ) : (
                      <AddressDropdown
                        addresses={addresses}
                        selectedAddress={selectedAddress}
                        onSelect={setSelectedAddress}
                      />
                    )}
                  </div>
                </section>

                {/* Payment Summary Card */}
                <section
                  aria-label="Ringkasan pembayaran"
                  className="bg-light-surface-card border border-light-outline-variant rounded-stitch-md p-gutter-lg flex flex-col gap-gutter-md"
                >
                  <h2 className="font-stitch-title text-title-md text-light-on-surface">
                    Ringkasan Pembayaran
                  </h2>

                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-stitch-body text-body-md text-light-on-surface-variant">
                        Subtotal ({totalUnitsCount} unit)
                      </span>
                      <span className="font-stitch-title text-title-sm text-light-on-surface tabular-nums">
                        {formatRupiah(serverSubtotal)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-stitch-body text-body-md text-light-on-surface-variant">
                        Diskon Voucher (Mock)
                      </span>
                      <span className="font-stitch-title text-title-sm text-stitch-primary tabular-nums">
                        - {formatRupiah(mockVoucherDiscount)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
                    <span className="font-stitch-title text-title-md text-light-on-surface">
                      Total Pembayaran
                    </span>
                    <span className="font-stitch-headline text-headline-md text-stitch-primary tabular-nums">
                      {formatRupiah(previewFinalTotal)}
                    </span>
                  </div>

                  {mockVoucherDiscount > 0 && (
                    <div className="px-gutter-md py-gutter-sm rounded-stitch-md bg-sakura-soft text-on-sakura flex items-center justify-between gap-gutter-sm">
                      <span className="inline-flex items-center gap-1.5 font-stitch-label text-label-md">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          savings
                        </span>
                        <span>Total Hemat (Preview)</span>
                      </span>
                      <span className="font-stitch-label text-label-lg tabular-nums">
                        {formatRupiah(mockVoucherDiscount)}
                      </span>
                    </div>
                  )}

                  {/* Desktop Checkout CTA */}
                  <div className="hidden lg:flex flex-col gap-gutter-sm pt-gutter-xs">
                    {authedUser ? (
                      <button
                        type="button"
                        onClick={openCheckoutReview}
                        disabled={checkoutLoading}
                        className="min-h-[48px] w-full rounded-full bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover font-stitch-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change disabled:opacity-50"
                      >
                        {checkoutLoading ? "Memproses…" : "Lanjut ke Pembayaran"}
                      </button>
                    ) : (
                      <Link
                        href="/login"
                        className="min-h-[48px] w-full rounded-full bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover font-stitch-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
                      >
                        Masuk untuk Checkout
                      </Link>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}
        </main>

        {/* 4. Sticky Bottom Checkout Bar (Mobile & Tablet) */}
        {!loading && !error && items.length > 0 && (
          <div className="lg:hidden fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] md:max-w-[840px] z-30 bg-light-surface-card border-t border-light-outline-variant shadow-[0_-4px_16px_rgba(30,36,33,0.06)] px-page-margin py-gutter-md flex items-center justify-between gap-gutter-md">
            <div className="flex flex-col min-w-0">
              <span className="font-stitch-body text-body-sm text-light-on-surface-variant">
                Total Pembayaran
              </span>
              <span className="font-stitch-headline text-headline-md text-stitch-primary tabular-nums">
                {formatRupiah(previewFinalTotal)}
              </span>
              <span className="font-stitch-label text-label-sm text-stitch-on-secondary-container tabular-nums">
                {mockVoucherDiscount > 0
                  ? `Hemat ${formatRupiah(mockVoucherDiscount)}`
                  : "Harga Terbaik"}
              </span>
            </div>

            {authedUser ? (
              <button
                type="button"
                onClick={openCheckoutReview}
                disabled={checkoutLoading}
                className="min-h-[48px] px-gutter-lg rounded-full bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover font-stitch-label text-label-lg inline-flex items-center justify-center shrink-0 transition-colors duration-state-change ease-state-change disabled:opacity-50"
              >
                {checkoutLoading ? "Memproses…" : "Lanjut ke Pembayaran"}
              </button>
            ) : (
              <Link
                href="/login"
                className="min-h-[48px] px-gutter-lg rounded-full bg-stitch-primary text-stitch-on-primary hover:bg-primary-hover font-stitch-label text-label-lg inline-flex items-center justify-center shrink-0 transition-colors duration-state-change ease-state-change"
              >
                Masuk untuk Bayar
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Login Prompt Modal */}
      <LoginPromptModal isOpen={showLoginPrompt} onClose={() => setShowLoginPrompt(false)} />

      {/* Checkout Review Modal */}
      <CheckoutReviewModal
        isOpen={showCheckoutReview}
        onClose={() => setShowCheckoutReview(false)}
        onConfirm={handleConfirmCheckout}
        items={items}
        grandTotal={serverSubtotal}
        selectedAddress={selectedAddress}
        selectedDelivery={selectedDelivery}
        isProcessing={checkoutLoading}
      />

      {/* Checkout Confirmation Modal */}
      {checkoutResult && (
        <CheckoutConfirmationModal
          result={checkoutResult}
          deliveryOptions={deliveryMethods}
          onClose={() => {
            setCheckoutResult(null);
            void loadCart(false);
          }}
          onPayNow={() => router.push(`/payment/${checkoutResult.data.transactionId}`)}
        />
      )}
    </div>
  );
}
