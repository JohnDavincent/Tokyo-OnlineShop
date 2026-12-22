import { UnitList } from "../../../types/api";
import { normalizeUnit } from "../../../services/config";

export const NO_IMAGE_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'><rect width='400' height='400' fill='%23F0F5F1'/><text x='200' y='205' fill='%2364706A' font-size='26' font-family='sans-serif' font-weight='600' text-anchor='middle'>Tokyo GO!</text></svg>";

export function resolveProductImage(url?: string | null): string {
  if (!url) return NO_IMAGE_SVG;
  if (url.startsWith("data:") || url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  if (url.startsWith("/images/stitch/")) {
    return url;
  }
  const filename = url.split("/").pop();
  return filename ? `/${filename}` : NO_IMAGE_SVG;
}

export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

export function splitCountdown(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    days: pad(days),
    hours: pad(hours),
    minutes: pad(minutes),
    seconds: pad(seconds),
  };
}

export function getCategoryIcon(categoryName: string): string {
  const name = categoryName.toLowerCase();
  if (name.includes("minum") || name.includes("kopi") || name.includes("teh")) return "local_cafe";
  if (name.includes("susu") || name.includes("milk")) return "local_drink";
  if (name.includes("sirup") || name.includes("syrup")) return "wine_bar";
  if (name.includes("rokok")) return "inventory_2";
  if (name.includes("sabun") || name.includes("deterjen")) return "soap";
  if (name.includes("kue") || name.includes("roti")) return "bakery_dining";
  if (name.includes("bumbu") || name.includes("dapur") || name.includes("masak") || name.includes("minyak")) {
    return "soup_kitchen";
  }
  if (name.includes("obat") || name.includes("kesehatan")) return "medication";
  if (name.includes("snack") || name.includes("keripik") || name.includes("biskuit") || name.includes("makanan")) {
    return "cookie";
  }
  if (name.includes("perawatan") || name.includes("mandi")) return "spa";
  if (name.includes("pokok") || name.includes("pangan") || name.includes("beras")) return "rice_bowl";
  if (name.includes("rumah") || name.includes("bersih")) return "cleaning_services";
  return "category";
}

export interface ProductUnitSummary {
  retailUnit: UnitList | null;
  wholesaleUnit: UnitList | null;
}

export function splitProductUnits(unitList?: UnitList[]): ProductUnitSummary {
  if (!unitList || unitList.length === 0) {
    return { retailUnit: null, wholesaleUnit: null };
  }

  const available = unitList.filter((u) => u.status === "AVAILABLE" && u.sellPrice > 0);
  const pool = available.length > 0 ? available : unitList.filter((u) => u.sellPrice > 0);
  if (pool.length === 0) {
    return { retailUnit: unitList[0] ?? null, wholesaleUnit: null };
  }

  const sorted = [...pool].sort((a, b) => {
    const qtyA = a.convertQuantity || 1;
    const qtyB = b.convertQuantity || 1;
    if (qtyA !== qtyB) return qtyA - qtyB;
    return a.sellPrice - b.sellPrice;
  });

  const retailUnit = sorted[0];
  const candidateWholesale = sorted.length > 1 ? sorted[sorted.length - 1] : null;
  const wholesaleUnit =
    candidateWholesale && candidateWholesale.unit !== retailUnit.unit ? candidateWholesale : null;

  return { retailUnit, wholesaleUnit };
}

export function formatShortUnit(rawUnit: string): string {
  const norm = normalizeUnit(rawUnit);
  if (norm === "Box") return "Dus";
  return norm;
}
