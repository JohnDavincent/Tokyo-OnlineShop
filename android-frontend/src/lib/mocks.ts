import type { ImageSourcePropType } from 'react-native';

export interface PromoBannerMock {
  id: string;
  badgeLeft: string;
  badgeRight: string;
  title: string;
  subtitle: string;
  image: ImageSourcePropType;
  route: '/catalog' | '/cart';
}

export interface FlashSaleItemMock {
  id: string;
  name: string;
  image: ImageSourcePropType;
  discountPercent: number;
  retailPrice: number;
  retailOriginalPrice: number;
  retailUnit: string;
  wholesalePrice: number;
  wholesaleUnit: string;
  soldPercent: number;
  remainingStock: number;
}

export interface MockVoucher {
  code: string;
  rate: number;
  label: string;
}

export const ANNOUNCEMENT_MOCK =
  'Selamat datang di Tokyo GO! — Belanja kebutuhan harian Eceran & Grosir lebih hemat.';

export const STORE_STATUS_MOCK = {
  storeName: 'Tokyo GO!',
  openHour: 7,
  closeHour: 21,
  openLabel: '07.00',
  closeLabel: '21.00',
  address: 'Jl. Yos Sudarso Pelantar 1, Sei Guntung',
  whatsappLabel: '0821 3397 8145',
  whatsappNumber: '6282133978145',
  hoursDetail:
    'Senin – Minggu: 07.00 – 21.00 WIB • Pengiriman grosir diproses di hari yang sama sebelum 15.00 WIB.',
};

export const PROMO_BANNERS_MOCK: PromoBannerMock[] = [
  {
    id: 'sakura-spring',
    badgeLeft: 'SAKURA SPRING',
    badgeRight: 'HEMAT',
    title: 'Kebutuhan Rumah Harga Grosir Lebih Hemat',
    subtitle: 'Beli satuan tetap murah, beli dus makin untung.',
    image: require('../../assets/stitch/promo_basket.jpg') as ImageSourcePropType,
    route: '/catalog',
  },
  {
    id: 'grosir-warung',
    badgeLeft: 'STOK WARUNG',
    badgeRight: 'GROSIR',
    title: 'Belanja Pakai Harga Dus & Renceng',
    subtitle: 'Pilih satuan Pcs, Pack, atau Dus langsung di tiap produk.',
    image: require('../../assets/stitch/promo_basket.jpg') as ImageSourcePropType,
    route: '/catalog',
  },
  {
    id: 'ambil-di-toko',
    badgeLeft: 'PICKUP & ANTAR',
    badgeRight: 'CEPAT',
    title: 'Ambil di Toko atau Antar Sekitar Guntung',
    subtitle: 'Pesanan grosir sebelum 15.00 WIB diproses hari yang sama.',
    image: require('../../assets/stitch/promo_basket.jpg') as ImageSourcePropType,
    route: '/cart',
  },
];

export const FLASH_SALE_MOCK = {
  subtitle: 'Diskon sampai 10% • s/d 15 Jan 23.59',
  initialCountdownSeconds: 24 * 86400 + 9 * 3600 + 29 * 60 + 5,
  items: [
    {
      id: 'mock-flash-abc-chocomalt',
      name: 'ABC Kopi Botol 200ml [Chocomalt]',
      image: require('../../assets/stitch/prod_kopi_abc.jpg') as ImageSourcePropType,
      discountPercent: 10,
      retailPrice: 4200,
      retailOriginalPrice: 4800,
      retailUnit: 'Btl',
      wholesalePrice: 40500,
      wholesaleUnit: 'Dus',
      soldPercent: 12,
      remainingStock: 20,
    },
    {
      id: 'mock-flash-abc-kopisusu',
      name: 'ABC Kopi Botol 200ml [Kopi Susu]',
      image: require('../../assets/stitch/prod_kopi_abc.jpg') as ImageSourcePropType,
      discountPercent: 10,
      retailPrice: 4200,
      retailOriginalPrice: 4800,
      retailUnit: 'Btl',
      wholesalePrice: 40500,
      wholesaleUnit: 'Dus',
      soldPercent: 8,
      remainingStock: 20,
    },
  ] satisfies FlashSaleItemMock[],
};

export const PRICE_ALERT_MOCK = {
  id: 'mock-price-alert-pop-ice',
  badgeText: 'BERLAKU',
  validUntilLabel: 's/d 15 Jan 00.00 WIB',
  productName: 'Pop Ice Es Blender 25gr [Coklat] (isi 10 bks)',
  promoPrice: 12000,
  promoTag: 'Harga Extra',
  normalPrice: 13000,
  trendNote: '▲ Naik Setelah Promo',
  countdownSeconds: 23 * 86400 + 9 * 3600 + 29 * 60 + 46,
  quotaNotePrefix: 'Maks. 10 per pelanggan • Sisa kuota Anda:',
  remainingQuota: 10,
};

export const CART_VOUCHERS_MOCK: MockVoucher[] = [
  { code: 'GO10', rate: 0.1, label: 'GO10 • Diskon 10%' },
  { code: 'HEMAT20', rate: 0.2, label: 'HEMAT20 • Diskon 20%' },
];

export function findMockVoucher(codeRaw: string): MockVoucher | null {
  const code = codeRaw.trim().toUpperCase();
  if (!code) return null;
  return CART_VOUCHERS_MOCK.find((v) => v.code === code) ?? null;
}
