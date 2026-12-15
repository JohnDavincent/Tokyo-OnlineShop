"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearAdminAuth, getAdminEmail } from "../../../services/adminAuth";
import { getAdminPaymentInboxCount } from "../../../services/adminPaymentService";

function NavIcon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  const icons: Record<string, React.ReactNode> = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </>
    ),
    products: (
      <>
        <path d="m7.5 4.27 9 5.15" />
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
      </>
    ),
    transactions: (
      <>
        <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
        <path d="M8 7h8M8 11h8M8 15h5" strokeLinecap="round" />
      </>
    ),
    customers: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    vouchers: (
      <>
        <path d="M3 8.5V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 7V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-7Z" strokeLinejoin="round" />
        <path d="M14 8.5 10 15.5" strokeLinecap="round" />
        <circle cx="10" cy="9.5" r="1" />
        <circle cx="14" cy="14.5" r="1" />
      </>
    ),
    payments: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20" strokeLinecap="round" />
        <path d="M6 15h4" strokeLinecap="round" />
      </>
    ),
    sales: (
      <>
        <path d="M3 3v16a2 2 0 0 0 2 2h16" strokeLinecap="round" />
        <path d="m7 14 4-4 4 4 5-6" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
    site: (
      <>
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M8 21h8m-4-4v4" strokeLinecap="round" />
      </>
    ),
    logout: (
      <>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" strokeLinecap="round" />
        <path d="m16 17 5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  };

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      {icons[name]}
    </svg>
  );
}

interface NavItem {
  href: string;
  label: string;
  icon: string;
  /** Marks a nav entry that shows a live count. */
  badge?: "payments";
}

const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/products", label: "Product", icon: "products" },
  { href: "/admin/transactions", label: "Transaction", icon: "transactions" },
  { href: "/admin/payments", label: "Payment", icon: "payments", badge: "payments" },
  { href: "/admin/customers", label: "Customer", icon: "customers" },
  { href: "/admin/vouchers", label: "Voucher", icon: "vouchers" },
  { href: "/admin/sales", label: "Sales", icon: "sales" },
  { href: "/admin/site", label: "Dashboard Panel", icon: "site" },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const adminEmail = typeof window !== "undefined" ? getAdminEmail() : null;
  const [pendingPayments, setPendingPayments] = useState(0);

  // Payments arrive on their own, so the badge polls instead of waiting for a navigation.
  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      try {
        const count = await getAdminPaymentInboxCount();
        if (!cancelled) setPendingPayments(count.waitingConfirmation);
      } catch {
        // A failing badge should never take the panel down.
      }
    }

    refresh();
    const poll = setInterval(refresh, 20000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [pathname]);

  function isActive(href: string) {
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  }

  function handleLogout() {
    clearAdminAuth();
    router.replace("/admin/login");
  }

  return (
    <aside className="sticky top-0 flex h-dvh w-14 shrink-0 flex-col overflow-y-auto bg-[var(--admin-sidebar-bg)] px-1.5 py-4 lg:w-64 lg:px-4 lg:py-6">
      <Link href="/admin" aria-label="Tokyo GO admin dashboard" className="flex min-h-11 items-center justify-center gap-3 lg:justify-start lg:px-2">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#7bfeb8] font-headline text-lg font-extrabold text-[#003627]">
          T
        </div>
        <div className="hidden lg:block">
          <p className="font-headline text-base font-extrabold tracking-[-0.02em] text-white">Tokyo GO</p>
          <p className="text-[0.6rem] font-bold uppercase tracking-[0.22em] text-[var(--admin-sidebar-active-text)]">
            Admin Panel
          </p>
        </div>
      </Link>

      <nav aria-label="Admin navigation" className="mt-5 flex flex-1 flex-col gap-1 lg:mt-8">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-11 items-center justify-center gap-3 rounded-xl text-sm font-semibold transition-colors lg:justify-start lg:px-3 lg:py-2.5 ${
                active
                  ? "bg-[var(--admin-sidebar-active-bg)] text-[var(--admin-sidebar-active-text)]"
                  : "text-[var(--admin-sidebar-text)] hover:bg-white/5 hover:text-white"
              }`}
            >
              <NavIcon name={item.icon} />
              <span className="sr-only lg:not-sr-only lg:flex-1">{item.label}</span>
              {item.badge === "payments" && pendingPayments > 0 && (
                <span className="absolute top-0 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#feaa00] px-1 text-[0.6rem] font-extrabold text-[#003627] lg:static lg:h-5 lg:min-w-5 lg:px-1.5">
                  {pendingPayments > 99 ? "99+" : pendingPayments}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 pt-4">
        {adminEmail && (
          <p className="hidden truncate px-3 pb-2 text-xs text-[var(--admin-sidebar-text)] lg:block" title={adminEmail}>
            {adminEmail}
          </p>
        )}
        <button
          onClick={handleLogout}
          title="Log out"
          className="flex min-h-11 w-full items-center justify-center gap-3 rounded-xl text-sm font-semibold text-[var(--admin-sidebar-text)] transition-colors hover:bg-white/5 hover:text-white lg:justify-start lg:px-3 lg:py-2.5"
        >
          <NavIcon name="logout" />
          <span className="sr-only lg:not-sr-only">Log out</span>
        </button>
      </div>
    </aside>
  );
}
