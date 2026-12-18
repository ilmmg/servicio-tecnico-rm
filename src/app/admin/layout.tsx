"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Sidebar from "./components/Sidebar";
import { Toaster } from "sonner";
import { Menu, Snowflake, ClipboardList, LayoutDashboard, Package, ShoppingCart } from "lucide-react";
import { useTheme } from "@/lib/ThemeProvider";

const MOBILE_TABS = [
  { href: "/admin/ordenes", label: "Órdenes", icon: ClipboardList },
  { href: "/admin", label: "Inicio", icon: LayoutDashboard },
  { href: "/admin/inventario", label: "Stock", icon: Package },
  { href: "/admin/ventas", label: "Ventas", icon: ShoppingCart },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme } = useTheme();
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-rm-black transition-colors duration-300">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[150] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-rm-blue focus:text-white focus:font-bold"
      >
        Saltar al contenido
      </a>
      <Toaster position="top-center" theme={theme} richColors duration={3000} />

      {/* Mobile Top Bar */}
      <div className="lg:hidden sticky top-0 z-30 bg-rm-surface/95 backdrop-blur-md border-b border-rm-border flex items-center justify-between px-4 h-14">
        <Link href="/admin/ordenes" className="flex items-center gap-2">
          <div className="p-1.5 bg-rm-blue/15 rounded-lg border border-rm-blue/25">
            <Snowflake className="w-4 h-4 text-rm-blue" />
          </div>
          <span className="font-bold tracking-tight text-sm text-white">RM ADMIN</span>
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Menú y preferencias"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
            className="p-2.5 text-rm-text-muted hover:text-rm-blue rounded-lg active:scale-90 transition-all"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      <main id="main-content" className="lg:ml-64 min-h-screen transition-all duration-300">
        <div className="p-4 pb-24 lg:p-6 lg:pb-6 max-w-[1400px] mx-auto w-full">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-rm-surface/95 backdrop-blur-md border-t border-rm-border shadow-[0_-2px_10px_rgba(0,0,0,0.08)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4">
          {MOBILE_TABS.map((tab) => {
            const isActive =
              tab.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center min-h-[56px] gap-1 text-xs transition-colors active:scale-95 ${
                  isActive ? "font-bold text-rm-blue" : "font-semibold text-rm-text-muted hover:text-white"
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-rm-blue" />
                )}
                <Icon className={`w-5 h-5 ${isActive ? "text-rm-blue" : ""}`} />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
