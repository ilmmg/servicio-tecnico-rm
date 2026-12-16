"use client";

import {
  Package,
  ClipboardList,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  Plus,
  ShoppingCart,
} from "lucide-react";
import { useInventory } from "@/lib/hooks/useInventory";
import { useOrders } from "@/lib/hooks/useOrders";
import { useSales } from "@/lib/hooks/useSales";
import { formatCurrency, ESTADO_ORDEN_LABELS, ESTADO_ORDEN_COLORS } from "@/lib/utils";
import StatsCard from "./components/StatsCard";
import Link from "next/link";

export default function AdminDashboard() {
  const { loaded: invLoaded, getStats: getInvStats } = useInventory();
  const { ordenes, loaded: ordLoaded, getStats: getOrdStats } = useOrders();
  const { ventas, loaded: salesLoaded } = useSales();

  if (!invLoaded || !ordLoaded || !salesLoaded) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-rm-blue border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const invStats = getInvStats();
  const ordStats = getOrdStats();
  const now = new Date();
  const hoyStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const ingresosHoy = ventas.filter((v) => v.fecha.startsWith(hoyStr)).reduce((sum, v) => sum + v.total, 0);

  return (
    <div className="space-y-5 sm:space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Inicio</h1>
          <p className="text-rm-text-muted mt-0.5 text-sm">RM Servicio Técnico</p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
          <Link
            href="/admin/ordenes?nueva=1"
            className="btn-pill-blue flex items-center justify-center gap-2 px-5 py-3 text-sm min-h-[44px] active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4" /> Nueva Orden
          </Link>
          <Link
            href="/admin/ordenes"
            className="btn-glass flex items-center justify-center gap-2 px-5 py-3 text-sm min-h-[44px] active:scale-95 transition-transform"
          >
            <ClipboardList className="w-4 h-4" /> Ver Órdenes
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatsCard
          title="Órdenes Activas"
          value={ordStats.ordenesActivas ?? 0}
          href="/admin/ordenes"
          icon={<ClipboardList className="w-5 h-5 sm:w-6 sm:h-6" />}
          color="text-amber-400"
        />
        <StatsCard
          title="Entregadas Hoy"
          value={ordStats.ordenesCompletadasHoy ?? 0}
          href="/admin/ordenes"
          icon={<CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" />}
          color="text-rm-blue"
        />
        <StatsCard
          title="Ingresos Hoy"
          value={formatCurrency(ingresosHoy)}
          href="/admin/ventas"
          icon={<DollarSign className="w-5 h-5 sm:w-6 sm:h-6" />}
          color="text-emerald-400"
        />
        <StatsCard
          title="Stock Bajo"
          value={invStats.stockBajo ?? 0}
          href="/admin/inventario"
          icon={<AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" />}
          color={(invStats.stockBajo ?? 0) > 0 ? "text-red-400" : "text-rm-text-muted"}
        />
      </div>

      {ordenes.length > 0 && (
        <div className="liquid-glass rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-6 py-3.5 border-b border-white/5 flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-white">Últimas Órdenes</h2>
            <Link href="/admin/ordenes" className="text-xs font-semibold text-rm-blue hover:underline">
              Ver todas &rarr;
            </Link>
          </div>
          <div className="divide-y divide-white/5">
            {ordenes.slice(0, 5).map((orden) => (
              <Link
                href={`/admin/ordenes?orden=${orden.id}`}
                key={orden.id}
                className="px-4 sm:px-6 py-3.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors active:bg-white/[0.04]"
              >
                <div className="min-w-0 flex-1 mr-3">
                  <div className="flex items-center gap-2">
                    {orden.numeroOrden ? (
                      <span className="text-[11px] font-mono font-bold text-rm-blue">
                        #{orden.numeroOrden}
                      </span>
                    ) : null}
                    <p className="font-semibold text-white text-sm sm:text-base truncate">
                      {orden.clienteNombre}
                    </p>
                  </div>
                  <p className="text-xs sm:text-sm text-rm-text-muted truncate">
                    {orden.equipo} {orden.marca}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-bold border whitespace-nowrap shrink-0 ${
                    ESTADO_ORDEN_COLORS[orden.estado] || "bg-white/5 text-rm-text-muted border-white/10"
                  }`}
                >
                  {ESTADO_ORDEN_LABELS[orden.estado] || orden.estado}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <Link
          href="/admin/inventario"
          className="group liquid-glass glass-shine rounded-2xl p-4 sm:p-6 hover:-translate-y-0.5 transition-all duration-300 active:scale-[0.98]"
        >
          <div className="flex items-center gap-3 mb-2 sm:mb-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-rm-blue/15 border border-rm-blue/15 text-rm-blue group-hover:scale-110 transition-transform">
              <Package className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-lg font-bold text-white truncate">Inventario</h3>
              <p className="text-[11px] sm:text-xs text-rm-text-muted truncate">
                {invStats.totalProductos ?? 0} prod · {invStats.totalUnidades ?? 0} u.
              </p>
            </div>
          </div>
          <div className="flex items-center text-rm-blue text-xs sm:text-sm font-semibold">Ir al stock &rarr;</div>
        </Link>

        <Link
          href="/admin/ventas"
          className="group liquid-glass glass-shine rounded-2xl p-4 sm:p-6 hover:-translate-y-0.5 transition-all duration-300 active:scale-[0.98]"
        >
          <div className="flex items-center gap-3 mb-2 sm:mb-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-rm-blue/15 border border-rm-blue/15 text-rm-blue group-hover:scale-110 transition-transform">
              <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-lg font-bold text-white truncate">Punto de Venta</h3>
              <p className="text-[11px] sm:text-xs text-rm-text-muted truncate">Cobros y tickets</p>
            </div>
          </div>
          <div className="flex items-center text-rm-blue text-xs sm:text-sm font-semibold">Ir a ventas &rarr;</div>
        </Link>
      </div>
    </div>
  );
}
