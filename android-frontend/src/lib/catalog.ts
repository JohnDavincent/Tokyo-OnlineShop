import type { Product, Unit } from './api';

export const rupiah = (value: number) => 'Rp ' + value.toLocaleString('id-ID', { maximumFractionDigits: 0 });
export const unitPrice = (unit: Unit) => isDiscounted(unit) ? unit.discountPrice! : unit.sellPrice;
export const isDiscounted = (unit: Unit) =>
  unit.discountPrice != null && unit.discountPrice > 0 && unit.discountPrice < unit.sellPrice;
export const sellable = (unit: Unit) => unit.sellPrice > 0 &&
  !['OUT_OF_STOCK', 'REMOVED', 'IS_NOT_AVAILABLE'].includes(unit.status ?? '');

export function displayUnit(product: Product, promotional = false) {
  const units = (product.unitList ?? []).filter(sellable);
  if (promotional) return units.find(isDiscounted);
  return units.find((unit) => /^pcs|^piece/i.test(unit.unit)) ?? units[0];
}

export function promotionItems(products: Product[]) {
  return products.filter((product) => displayUnit(product, true));
}

export function statusName(status: string) {
  const labels: Record<string, string> = {
    WAITING_PAYMENT: 'Menunggu pembayaran',
    WAITING_CONFIRMATION: 'Menunggu konfirmasi',
    PAID: 'Pembayaran diterima',
    REJECTED: 'Pembayaran ditolak',
    SUCCESS: 'Pesanan dikonfirmasi',
    FAILED: 'Pesanan gagal',
    EXPIRED: 'Kedaluwarsa',
    PENDING: 'Dalam proses',
  };
  return labels[status] ?? status;
}
