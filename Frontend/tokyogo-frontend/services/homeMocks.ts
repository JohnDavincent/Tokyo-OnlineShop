export interface PromoBannerMock {
  id: string;
  badgeLeft: string;
  badgeRight: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  imageAlt: string;
  href: string;
}

export interface FlashSaleItemMock {
  id: string;
  name: string;
  imageUrl: string;
  imageAlt: string;
  discountPercent: number;
  retailPrice: number;
  retailOriginalPrice: number;
  retailUnit: string;
  wholesalePrice: number;
  wholesaleUnit: string;
  soldPercent: number;
  remainingStock: number;
}

export interface PriceChangeAlertMock {
  id: string;
  badgeText: string;
  validUntilLabel: string;
  productName: string;
  promoPrice: number;
  promoTag: string;
  normalPrice: number;
  trendNote: string;
  countdownSeconds: number;
  quotaNotePrefix: string;
  remainingQuota: number;
}

export const ANNOUNCEMENT_TICKER_MOCK =
  "Selamat datang di Tokyo GO! — Belanja kebutuhan harian Eceran & Grosir lebih hemat.";

export const STORE_STATUS_MOCK = {
  storeName: "Tokyo GO!",
  openHour: 8,
  closeHour: 17,
  closeLabel: "17.00",
  hoursDetail:
    "Senin – Minggu: 08.00 – 17.00 WIB • Pengiriman grosir diproses di hari yang sama sebelum 15.00 WIB.",
  storefrontImage: "/images/stitch/storefront_icon.jpg",
  storefrontAlt: "Ilustrasi toko Tokyo GO!",
} as const;

export const PROMO_BANNERS_MOCK: PromoBannerMock[] = [
  {
    id: "sakura-spring",
    badgeLeft: "SAKURA SPRING",
    badgeRight: "HEMAT",
    title: "Kebutuhan Rumah Harga Grosir Lebih Hemat",
    subtitle: "Beli satuan tetap murah, beli dus makin untung.",
    imageUrl: "/images/stitch/promo_basket.jpg",
    imageAlt: "Keranjang belanja kebutuhan rumah tangga",
    href: "/product/category",
  },
  {
    id: "grosir-warung",
    badgeLeft: "STOK WARUNG",
    badgeRight: "GROSIR",
    title: "Belanja Pakai Harga Dus & Renceng",
    subtitle: "Pilih satuan Pcs, Pack, atau Box langsung di tiap produk.",
    imageUrl: "/images/stitch/promo_basket.jpg",
    imageAlt: "Paket grosir kebutuhan warung",
    href: "/product/category",
  },
  {
    id: "ambil-di-toko",
    badgeLeft: "PICKUP & ANTAR",
    badgeRight: "CEPAT",
    title: "Ambil di Toko atau Antar Sekitar Guntung",
    subtitle: "Pesanan grosir sebelum 15.00 WIB diproses hari yang sama.",
    imageUrl: "/images/stitch/promo_basket.jpg",
    imageAlt: "Pengiriman Tokyo GO!",
    href: "/cart",
  },
];

export const FLASH_SALE_MOCK = {
  subtitle: "Diskon sampai 10% • s/d 15 Jan 23.59",
  // 24 hari 09 jam 29 menit 05 detik (mock countdown)
  initialCountdownSeconds: 24 * 86400 + 9 * 3600 + 29 * 60 + 5,
  items: [
    {
      id: "mock-flash-abc-chocomalt",
      name: "ABC Kopi Botol 200ml [Chocomalt]",
      imageUrl: "/images/stitch/prod_kopi_abc.jpg",
      imageAlt: "ABC Kopi Botol 200ml Chocomalt",
      discountPercent: 10,
      retailPrice: 4200,
      retailOriginalPrice: 4800,
      retailUnit: "Btl",
      wholesalePrice: 40500,
      wholesaleUnit: "Dus",
      soldPercent: 12,
      remainingStock: 20,
    },
    {
      id: "mock-flash-abc-kopisusu",
      name: "ABC Kopi Botol 200ml [Kopi Susu]",
      imageUrl: "/images/stitch/prod_kopi_abc.jpg",
      imageAlt: "ABC Kopi Botol 200ml Kopi Susu",
      discountPercent: 10,
      retailPrice: 4200,
      retailOriginalPrice: 4800,
      retailUnit: "Btl",
      wholesalePrice: 40500,
      wholesaleUnit: "Dus",
      soldPercent: 8,
      remainingStock: 20,
    },
  ] satisfies FlashSaleItemMock[],
};

export const PRICE_ALERT_MOCK: PriceChangeAlertMock = {
  id: "mock-price-alert-pop-ice",
  badgeText: "BERLAKU",
  validUntilLabel: "s/d 15 Jan 00.00 WIB",
  productName: "Pop Ice Es Blender 25gr [Coklat] (isi 10 bks)",
  promoPrice: 12000,
  promoTag: "Harga Extra",
  normalPrice: 13000,
  trendNote: "▲ Naik Setelah Promo",
  countdownSeconds: 23 * 86400 + 9 * 3600 + 29 * 60 + 46,
  quotaNotePrefix: "Maks. 10 per pelanggan • Sisa kuota Anda:",
  remainingQuota: 10,
};
