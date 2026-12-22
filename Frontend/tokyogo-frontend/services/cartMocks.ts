export interface MockVoucher {
  code: string;
  rate: number;
  label: string;
}

export const CART_VOUCHERS_MOCK: MockVoucher[] = [
  {
    code: "GO10",
    rate: 0.1,
    label: "GO10 • Diskon 10%",
  },
  {
    code: "HEMAT20",
    rate: 0.2,
    label: "HEMAT20 • Diskon 20%",
  },
];

export function findMockVoucher(codeRaw: string): MockVoucher | null {
  const code = codeRaw.trim().toUpperCase();
  if (!code) return null;
  return CART_VOUCHERS_MOCK.find((v) => v.code === code) ?? null;
}
