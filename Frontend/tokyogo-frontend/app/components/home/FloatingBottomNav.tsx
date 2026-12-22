"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useAuth } from "../../../hooks/useAuth";

const emptySubscribe = () => () => {};

interface FloatingBottomNavProps {
  cartCount: number;
  activeTab?: "home" | "category" | "promo" | "cart" | "orders" | "account";
}

export default function FloatingBottomNav({
  cartCount,
  activeTab = "home",
}: FloatingBottomNavProps) {
  const { user } = useAuth();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const authedUser = mounted ? user : null;

  const items = [
    {
      key: "home" as const,
      label: "Beranda",
      href: "/",
      icon: "home",
    },
    {
      key: "category" as const,
      label: "Kategori",
      href: "/product/category",
      icon: "grid_view",
    },
    {
      key: "promo" as const,
      label: "Promo",
      href: "/#flash-sale",
      icon: "percent",
    },
    {
      key: "cart" as const,
      label: "Keranjang",
      href: "/cart",
      icon: "shopping_cart",
      badge: cartCount,
    },
    {
      key: "orders" as const,
      label: "Pesanan",
      href: "/orders",
      icon: "receipt_long",
    },
    {
      key: "account" as const,
      label: authedUser ? "Akun" : "Masuk",
      href: authedUser ? "/profile" : "/login",
      icon: "person",
    },
  ];

  return (
    <nav
      aria-label="Navigasi Utama"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[398px] md:max-w-[520px] z-30 bg-light-surface-card/95 backdrop-blur-md border border-light-outline-variant rounded-stitch-xl shadow-[0_8px_24px_rgba(30,36,33,0.08)] px-gutter-sm py-gutter-sm"
    >
      <ul className="grid grid-cols-6 items-center">
        {items.map((item) => {
          const isActive = activeTab === item.key;
          return (
            <li key={item.key} className="relative">
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 transition-colors duration-state-change ease-state-change ${
                  isActive
                    ? "text-stitch-primary"
                    : "text-light-on-surface-variant hover:text-stitch-primary"
                }`}
              >
                <span
                  className={`relative w-8 h-6 rounded-full flex items-center justify-center ${
                    isActive ? "bg-stitch-secondary-container" : ""
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-[18px]"
                    style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      id="nav-cart-badge"
                      className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-stitch-primary text-stitch-on-primary font-stitch-label text-label-sm flex items-center justify-center tabular-nums"
                    >
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  )}
                </span>
                <span className="font-stitch-label text-label-sm">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
