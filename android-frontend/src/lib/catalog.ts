import type { Product, Unit } from './api';

export const rupiah = (value: number) => 'Rp ' + Math.round(value).toLocaleString('id-ID');
export const unitPrice = (unit: Unit) => (isDiscounted(unit) ? unit.discountPrice! : unit.sellPrice);
export const isDiscounted = (unit: Unit) =>
  unit.discountPrice != null && unit.discountPrice > 0 && unit.discountPrice < unit.sellPrice;
export const sellable = (unit: Unit) =>
  unit.sellPrice > 0 && !['OUT_OF_STOCK', 'REMOVED', 'IS_NOT_AVAILABLE'].includes(unit.status ?? '');

export function normalizeUnitLabel(rawUnit: string): string {
  const lo = rawUnit.toLowerCase();
  if (lo.includes('pcs') || lo.includes('piece')) return 'Pcs';
  if (lo.includes('pack') || lo.includes('pax')) return 'Pack';
  if (lo.includes('box') || lo.includes('dus')) return 'Dus';
  return rawUnit;
}

export function displayUnit(product: Product, promotional = false) {
  const units = (product.unitList ?? []).filter(sellable);
  if (promotional) return units.find(isDiscounted);
  return units.find((unit) => /^pcs|^piece/i.test(unit.unit)) ?? units[0];
}

export function splitProductUnits(product: Product): { retailUnit?: Unit; wholesaleUnit?: Unit } {
  const units = (product.unitList ?? []).filter(sellable);
  if (!units.length) return {};
  const sorted = [...units].sort((a, b) => {
    const qa = a.convertQuantity ?? 1;
    const qb = b.convertQuantity ?? 1;
    if (qa !== qb) return qa - qb;
    return unitPrice(a) - unitPrice(b);
  });
  const retailUnit = sorted[0];
  const last = sorted.length > 1 ? sorted[sorted.length - 1] : undefined;
  const wholesaleUnit = last && last.unit !== retailUnit.unit ? last : undefined;
  return { retailUnit, wholesaleUnit };
}

export function promotionItems(products: Product[]) {
  return products.filter((product) => displayUnit(product, true));
}

export function splitCountdown(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    days: pad(days),
    hours: pad(hours),
    minutes: pad(minutes),
    seconds: pad(seconds),
  };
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
