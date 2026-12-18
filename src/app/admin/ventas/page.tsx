"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  User,
  CreditCard,
  Receipt,
  Clock,
  Printer,
  X,
} from "lucide-react";
import { useInventory } from "@/lib/hooks/useInventory";
import { useSales } from "@/lib/hooks/useSales";
import { formatCurrency } from "@/lib/utils";
import type { Producto, CanalVenta, MetodoPago, Venta } from "@/lib/types";
import Modal from "../components/Modal";

function printTicket(venta: Venta) {
  const dateStr = new Date(venta.fecha).toLocaleString("es-AR");
  const printWindow = window.open("", "_blank");
  if (!printWindow) return;
  const itemsHtml = venta.items
    .map(
      (item) =>
        `<tr><td style="padding:4px 0;border-bottom:1px dashed #ccc;">${item.cantidad}x ${item.nombre}</td><td style="text-align:right;padding:4px 0;border-bottom:1px dashed #ccc;">${formatCurrency(item.precioUnitario * item.cantidad)}</td></tr>`
    )
    .join("");
  printWindow.document.write(
    `<html><head><title>Ticket - ${venta.id}</title><style>body{font-family:'Courier New',monospace;margin:0;padding:20px;width:300px;color:#000;}.center{text-align:center;}.bold{font-weight:bold;}table{width:100%;border-collapse:collapse;margin-top:10px;font-size:14px;}.total-row{font-size:16px;font-weight:bold;margin-top:10px;padding-top:10px;border-top:2px solid #000;display:flex;justify-content:space-between;}.footer{margin-top:20px;font-size:12px;text-align:center;color:#555;}</style></head><body><div class="center bold" style="font-size:18px;margin-bottom:5px;">RM Servicio Técnico</div><div class="center" style="font-size:12px;">Ruiz de los Llanos 3132</div><div class="center" style="font-size:12px;margin-bottom:15px;">Tel: 11 4972-3221</div><div style="font-size:12px;">Ticket: ${venta.id.split("-")[0].toUpperCase()}</div><div style="font-size:12px;">Fecha: ${dateStr}</div>${venta.clienteNombre ? `<div style="font-size:12px;">Cliente: ${venta.clienteNombre}</div>` : ""}<table>${itemsHtml}</table><div class="total-row"><span>TOTAL:</span><span>${formatCurrency(venta.total)}</span></div><div style="font-size:12px;margin-top:5px;">Pago: ${venta.metodoPago.toUpperCase()}</div><div class="footer">¡Gracias por su compra!<br/>Conserve este ticket para la garantía (30 días).</div></body></html>`
  );
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 250);
}

function VentasContent() {
  const { productos, loaded: invLoaded, deductStock } = useInventory();
  const { ventas, addVenta, loaded: salesLoaded } = useSales();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<"pos" | "history">("pos");
  const [mobilePosPane, setMobilePosPane] = useState<"catalog" | "cart">("catalog");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<{ p: Producto; qty: number }[]>([]);
  const [canal, setCanal] = useState<CanalVenta>("local");
  const [metodo, setMetodo] = useState<MetodoPago>("efectivo");
  const [cliente, setCliente] = useState("");
  const [lastVenta, setLastVenta] = useState<Venta | null>(null);

  useEffect(() => {
    if (!invLoaded || !searchParams) return;
    const pid = searchParams.get("productId");
    if (!pid) return;
    const product = productos.find((p) => p.id === pid);
    queueMicrotask(() => {
      if (product && product.cantidad > 0) {
        setCart((prev) => (prev.length === 0 ? [{ p: product, qty: 1 }] : prev));
        setActiveTab("pos");
      }
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", "/admin/ventas");
      }
    });
  }, [invLoaded, searchParams, productos]);

  const filteredProducts = useMemo(() => {
    const inStock = productos.filter((p) => p.cantidad > 0);
    if (!search.trim()) return inStock;
    const s = search.trim().toLowerCase();
    return inStock.filter(
      (p) => p.nombre.toLowerCase().includes(s) || p.categoria.toLowerCase().includes(s)
    );
  }, [productos, search]);

  const cartQtyById = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.p.id, item.qty);
    }
    return map;
  }, [cart]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );

  const total = useMemo(
    () => cart.reduce((sum, item) => sum + item.p.precio * item.qty, 0),
    [cart]
  );

  const addToCart = (p: Producto) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.p.id === p.id);
      if (existing) {
        if (existing.qty >= p.cantidad) return prev;
        return prev.map((item) =>
          item.p.id === p.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { p, qty: 1 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.p.id === id) {
          const newQty = item.qty + delta;
          if (newQty > 0 && newQty <= item.p.cantidad) {
            return { ...item, qty: newQty };
          }
        }
        return item;
      })
    );
  };

  const removeFromCart = (id: string) =>
    setCart((prev) => prev.filter((item) => item.p.id !== id));

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    const nVenta = await addVenta({
      items: cart.map((c) => ({
        productoId: c.p.id,
        nombre: c.p.nombre,
        cantidad: c.qty,
        precioUnitario: c.p.precio,
      })),
      total,
      canal,
      metodoPago: metodo,
      clienteNombre: cliente || undefined,
    });
    await deductStock(cart.map((c) => ({ productoId: c.p.id, cantidad: c.qty })));
    setCart([]);
    setCliente("");
    setMobilePosPane("catalog");
    setLastVenta(nVenta);
  };

  if (!invLoaded || !salesLoaded) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-rm-blue border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-6rem)]">
      <div className="mb-4 sm:mb-5">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Punto de Venta</h1>
        <p className="text-rm-text-muted mt-0.5 text-sm">Cobros rápidos y tickets</p>
      </div>

      <p className="sr-only" aria-live="polite">
        {cartCount > 0 ? `${cartCount} producto(s) en el carrito, total ${formatCurrency(total)}` : ""}
      </p>

      {/* Desktop Tabs */}
      <div className="hidden lg:flex gap-3 mb-6">
        <button
          type="button"
          aria-pressed={activeTab === "pos"}
          onClick={() => setActiveTab("pos")}
          className={`px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all text-sm active:scale-95 ${
            activeTab === "pos"
              ? "bg-rm-blue text-white"
              : "bg-rm-card border border-rm-border text-rm-text-muted hover:text-white"
          }`}
        >
          <ShoppingCart className="w-5 h-5" /> Punto de Venta
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "history"}
          onClick={() => setActiveTab("history")}
          className={`px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all text-sm active:scale-95 ${
            activeTab === "history"
              ? "bg-rm-blue text-white"
              : "bg-rm-card border border-rm-border text-rm-text-muted hover:text-white"
          }`}
        >
          <Receipt className="w-5 h-5" /> Historial
        </button>
      </div>

      {/* Mobile Tabs (Catálogo | Carrito | Historial) */}
      <div className="lg:hidden grid grid-cols-3 gap-2 mb-4">
        <button
          type="button"
          aria-pressed={activeTab === "pos" && mobilePosPane === "catalog"}
          onClick={() => {
            setActiveTab("pos");
            setMobilePosPane("catalog");
          }}
          className={`min-h-[44px] px-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all text-xs active:scale-95 ${
            activeTab === "pos" && mobilePosPane === "catalog"
              ? "bg-rm-blue text-white"
              : "bg-rm-card border border-rm-border text-rm-text-muted hover:text-white"
          }`}
        >
          Catálogo
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "pos" && mobilePosPane === "cart"}
          onClick={() => {
            setActiveTab("pos");
            setMobilePosPane("cart");
          }}
          className={`min-h-[44px] px-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all text-xs active:scale-95 ${
            activeTab === "pos" && mobilePosPane === "cart"
              ? "bg-rm-blue text-white"
              : "bg-rm-card border border-rm-border text-rm-text-muted hover:text-white"
          }`}
        >
          <ShoppingCart className="w-4 h-4 shrink-0" />
          <span>Carrito ({cartCount})</span>
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "history"}
          onClick={() => setActiveTab("history")}
          className={`min-h-[44px] px-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all text-xs active:scale-95 ${
            activeTab === "history"
              ? "bg-rm-blue text-white"
              : "bg-rm-card border border-rm-border text-rm-text-muted hover:text-white"
          }`}
        >
          <Receipt className="w-4 h-4 shrink-0" />
          <span>Historial</span>
        </button>
      </div>

      {activeTab === "pos" && (
        <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 flex-1 min-h-0">
          {/* CATALOG */}
          <div
            className={`${
              mobilePosPane === "catalog" ? "flex" : "hidden lg:flex"
            } flex-1 flex-col liquid-glass rounded-2xl overflow-hidden min-h-0`}
          >
            <div className="p-4 sm:p-5 border-b border-rm-border shrink-0">
              <h2 className="text-base sm:text-xl font-bold text-white mb-3 sm:mb-4">Catálogo</h2>
              <div className="relative">
                <label htmlFor="ventas-search" className="sr-only">
                  Buscar repuestos o productos
                </label>
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-rm-text-muted pointer-events-none" />
                <input
                  id="ventas-search"
                  type="text"
                  placeholder="Buscar repuestos..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className={`admin-input pl-11 ${search ? "pr-11" : ""}`}
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Limpiar búsqueda"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rm-text-muted hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                ) : null}
              </div>
            </div>
            <div
              className={`flex-1 overflow-y-auto p-4 sm:p-5 ${
                cart.length > 0 ? "pb-24 lg:pb-5" : ""
              }`}
            >
              <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                {filteredProducts.map((p) => {
                  const qtyInCart = cartQtyById.get(p.id) || 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addToCart(p)}
                      className={`text-left bg-rm-surface rounded-xl p-3 sm:p-4 border transition-colors group flex flex-col active:scale-95 ${
                        qtyInCart > 0
                          ? "border-rm-blue"
                          : "border-rm-border hover:border-rm-blue/50"
                      }`}
                    >
                      <div className="flex justify-between items-start mb-1.5 sm:mb-2 gap-1 w-full">
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-rm-card border border-rm-border text-rm-text-muted capitalize truncate">
                          {p.categoria}
                        </span>
                        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          x{p.cantidad}
                        </span>
                      </div>
                      <div className="flex-1 mb-1.5 sm:mb-2 w-full">
                        {p.imagen && (
                          <div className="relative w-full h-16 sm:h-24 bg-white rounded-lg mb-2 flex items-center justify-center p-1.5 overflow-hidden shadow-inner">
                            <Image
                              src={p.imagen}
                              alt={p.nombre}
                              fill
                              unoptimized
                              className="object-contain mix-blend-multiply p-1.5"
                              sizes="(max-width: 640px) 50vw, 200px"
                            />
                          </div>
                        )}
                        <h3 className="font-bold text-white text-sm line-clamp-2 group-hover:text-rm-blue transition-colors">
                          {p.nombre}
                        </h3>
                      </div>
                      {qtyInCart > 0 && (
                        <span className="inline-block text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 border border-blue-300 dark:bg-rm-blue/15 dark:text-rm-blue dark:border-rm-blue/30 mb-1.5 w-fit">
                          En carrito: {qtyInCart}
                        </span>
                      )}
                      <p className="text-base sm:text-lg font-extrabold text-white">
                        {formatCurrency(p.precio)}
                      </p>
                    </button>
                  );
                })}
                {filteredProducts.length === 0 && (
                  <div className="col-span-full py-10 text-center text-rm-text-muted text-sm">
                    Sin productos con stock.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* CART */}
          <div
            className={`${
              mobilePosPane === "cart" ? "flex" : "hidden lg:flex"
            } w-full lg:w-[380px] flex-col liquid-glass rounded-2xl overflow-hidden shrink-0`}
          >
            <div className="p-4 sm:p-5 border-b border-rm-border bg-rm-surface flex items-center gap-3 shrink-0">
              <ShoppingCart className="w-5 h-5 text-rm-blue" />
              <h2 className="text-base sm:text-lg font-bold text-white">Carrito</h2>
              {cartCount > 0 && (
                <span className="ml-auto bg-blue-100 text-blue-900 border border-blue-300 dark:bg-rm-blue/20 dark:text-rm-blue dark:border-rm-blue/30 text-xs font-bold px-2.5 py-0.5 rounded-full">
                  {cartCount}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 min-h-[120px]">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-rm-text-muted py-8">
                  <ShoppingCart className="w-10 h-10 sm:w-12 sm:h-12 mb-3 opacity-40" />
                  <p className="text-sm font-medium">Carrito vacío</p>
                  <button
                    type="button"
                    onClick={() => setMobilePosPane("catalog")}
                    className="lg:hidden mt-4 btn-glass px-4 py-2 text-xs"
                  >
                    Ir al catálogo
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map((item) => (
                    <div
                      key={item.p.id}
                      className="flex gap-3 bg-rm-surface rounded-xl p-3 border border-rm-border"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-white text-sm truncate">{item.p.nombre}</p>
                        <p className="text-rm-text-muted text-xs mt-0.5">
                          {formatCurrency(item.p.precio)} x {item.qty}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <p className="font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                          {formatCurrency(item.p.precio * item.qty)}
                        </p>
                        <div className="flex items-center gap-1 bg-rm-card border border-rm-border rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={() => updateQty(item.p.id, -1)}
                            aria-label={`Restar unidad de ${item.p.nombre}`}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center hover:bg-white/10 rounded-md text-white disabled:opacity-40 active:scale-90"
                            disabled={item.qty <= 1}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-bold w-6 text-center text-white">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.p.id, 1)}
                            aria-label={`Sumar unidad de ${item.p.nombre}`}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center hover:bg-white/10 rounded-md text-white disabled:opacity-40 active:scale-90"
                            disabled={item.qty >= item.p.cantidad}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.p.id)}
                            aria-label={`Quitar ${item.p.nombre} del carrito`}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center hover:bg-red-500/20 hover:text-red-700 dark:hover:text-red-400 rounded-md text-rm-text-muted ml-0.5 transition-colors active:scale-90"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* CHECKOUT */}
            {cart.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-rm-border bg-rm-surface space-y-3 sm:space-y-4 shrink-0">
              <div className="relative">
                <label htmlFor="venta-cliente" className="sr-only">
                  Nombre del cliente (opcional)
                </label>
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-rm-text-muted pointer-events-none" />
                <input
                  id="venta-cliente"
                  type="text"
                  placeholder="Cliente (opcional)"
                  value={cliente}
                  onChange={(e) => setCliente(e.target.value)}
                  className="admin-input pl-10"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="venta-canal"
                    className="text-xs uppercase font-bold text-rm-text-muted tracking-wider block mb-1.5"
                  >
                    Canal
                  </label>
                  <select
                    id="venta-canal"
                    value={canal}
                    onChange={(e) => setCanal(e.target.value as CanalVenta)}
                    className="admin-input"
                  >
                    <option value="local">Local</option>
                    <option value="mercadolibre">MercadoLibre</option>
                    <option value="instagram">Instagram</option>
                    <option value="otro">Otro</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="venta-pago"
                    className="text-xs uppercase font-bold text-rm-text-muted tracking-wider block mb-1.5"
                  >
                    Pago
                  </label>
                  <select
                    id="venta-pago"
                    value={metodo}
                    onChange={(e) => setMetodo(e.target.value as MetodoPago)}
                    className="admin-input"
                  >
                    <option value="efectivo">Efectivo</option>
                    <option value="mercadopago">MercadoPago</option>
                    <option value="transferencia">Transferencia</option>
                    <option value="tarjeta">Tarjeta</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-between items-end pt-2 border-t border-rm-border">
                <span className="text-rm-text-muted font-medium text-sm">Total</span>
                <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {formatCurrency(total)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCheckout}
                className="w-full btn-pill-blue py-3.5 min-h-[48px] font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform text-sm sm:text-base"
              >
                <CreditCard className="w-5 h-5" /> Completar Venta
              </button>
            </div>
            )}
          </div>

          {/* Mobile sticky Cart summary bar when browsing Catalog */}
          {mobilePosPane === "catalog" && cart.length > 0 && (
            <div className="lg:hidden fixed bottom-[68px] left-4 right-4 z-20">
              <button
                type="button"
                onClick={() => setMobilePosPane("cart")}
                className="w-full bg-rm-blue hover:bg-rm-blue-dark text-white rounded-2xl px-4 py-3.5 shadow-lg flex items-center justify-between gap-3 active:scale-[0.98] transition-transform"
              >
                <span className="flex items-center gap-2 font-bold text-sm">
                  <ShoppingCart className="w-5 h-5" />
                  Ver carrito ({cartCount})
                </span>
                <span className="font-extrabold text-base">{formatCurrency(total)}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === "history" && (
        <div className="flex-1 liquid-glass rounded-2xl overflow-hidden flex flex-col min-h-0">
          <div className="p-4 sm:p-6 border-b border-rm-border flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-rm-surface shrink-0">
            <div>
              <h2 className="text-base sm:text-xl font-bold text-white mb-0.5">
                Historial de Ventas
              </h2>
              <p className="text-rm-text-muted text-xs sm:text-sm">Operaciones registradas.</p>
            </div>
            <div className="bg-emerald-100 border border-emerald-300 text-emerald-900 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-400 px-3 sm:px-4 py-2 rounded-xl font-bold text-sm whitespace-nowrap w-fit">
              Total: {formatCurrency(ventas.reduce((acc, v) => acc + v.total, 0))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {ventas.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-rm-text-muted py-16">
                <Clock className="w-12 h-12 mb-3 opacity-40" />
                <p>No hay ventas aún.</p>
              </div>
            ) : (
              <>
                {/* Mobile Cards */}
                <div className="sm:hidden divide-y divide-rm-border">
                  {ventas.map((v) => {
                    const shortId = v.id.split("-")[0].toUpperCase();
                    return (
                      <div key={v.id} className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="min-w-0">
                            <p className="text-white text-sm font-semibold">
                              {new Date(v.fecha).toLocaleDateString("es-AR")}
                            </p>
                            <p className="text-xs text-rm-text-muted font-mono">{shortId}</p>
                          </div>
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold text-sm">
                            {formatCurrency(v.total)}
                          </span>
                        </div>
                        <p className="text-xs text-white line-clamp-2 mb-2.5">
                          {v.items.map((i) => `${i.cantidad}x ${i.nombre}`).join(", ")}
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 bg-white/5 border border-white/10 rounded text-xs font-bold text-rm-text-muted uppercase">
                              {v.metodoPago}
                            </span>
                            {v.clienteNombre && (
                              <span className="text-xs text-rm-text-muted">{v.clienteNombre}</span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => printTicket(v)}
                            aria-label={`Imprimir ticket de venta ${shortId}`}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-rm-blue/10 text-rm-blue hover:bg-rm-blue hover:text-white rounded-lg transition-colors active:scale-90"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {/* Desktop Table */}
                <table className="hidden sm:table w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-rm-surface/95 backdrop-blur-md z-10">
                    <tr>
                      <th className="px-5 py-4 text-xs font-bold text-rm-text-muted uppercase tracking-wider border-b border-rm-border">
                        Fecha
                      </th>
                      <th className="px-5 py-4 text-xs font-bold text-rm-text-muted uppercase tracking-wider border-b border-rm-border">
                        Cliente
                      </th>
                      <th className="px-5 py-4 text-xs font-bold text-rm-text-muted uppercase tracking-wider border-b border-rm-border">
                        Detalle
                      </th>
                      <th className="px-5 py-4 text-xs font-bold text-rm-text-muted uppercase tracking-wider border-b border-rm-border">
                        Pago
                      </th>
                      <th className="px-5 py-4 text-xs font-bold text-rm-text-muted uppercase tracking-wider border-b border-rm-border text-right">
                        Total
                      </th>
                      <th className="px-5 py-4 text-xs font-bold text-rm-text-muted uppercase tracking-wider border-b border-rm-border text-center">
                        Acción
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rm-border">
                    {ventas.map((v) => {
                      const shortId = v.id.split("-")[0].toUpperCase();
                      return (
                        <tr key={v.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="px-5 py-4">
                            <p className="text-white text-sm font-semibold">
                              {new Date(v.fecha).toLocaleDateString("es-AR")}
                            </p>
                            <p className="text-xs text-rm-text-muted font-mono">{shortId}</p>
                          </td>
                          <td className="px-5 py-4 text-sm text-rm-text-muted">
                            {v.clienteNombre || "Consumidor Final"}
                          </td>
                          <td className="px-5 py-4">
                            <div className="text-sm text-white line-clamp-2">
                              {v.items.map((i) => `${i.cantidad}x ${i.nombre}`).join(", ")}
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span className="px-2 py-1 bg-white/5 border border-white/10 rounded text-xs font-bold text-rm-text-muted uppercase">
                              {v.metodoPago}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                              {formatCurrency(v.total)}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <button
                              type="button"
                              onClick={() => printTicket(v)}
                              aria-label={`Imprimir ticket de venta ${shortId}`}
                              className="p-2 bg-rm-blue/10 text-rm-blue hover:bg-rm-blue hover:text-white rounded-lg transition-colors inline-flex"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </div>
      )}

      {/* SUCCESS MODAL */}
      <Modal
        isOpen={!!lastVenta}
        onClose={() => setLastVenta(null)}
        title="Venta Exitosa"
        maxWidth="max-w-sm"
      >
        <div className="text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-2xl font-extrabold text-white">
              {lastVenta && formatCurrency(lastVenta.total)}
            </h3>
            <p className="text-rm-text-muted text-sm mt-1">
              Registrado en {lastVenta?.metodoPago}
            </p>
          </div>
          <div className="flex flex-col gap-3 pt-4 border-t border-rm-border">
            <button
              type="button"
              onClick={() => {
                if (lastVenta) printTicket(lastVenta);
                setLastVenta(null);
              }}
              className="w-full btn-pill-blue py-3 font-bold flex items-center justify-center gap-2 active:scale-95"
            >
              <Printer className="w-5 h-5" /> Imprimir Ticket
            </button>
            <button
              type="button"
              onClick={() => setLastVenta(null)}
              className="w-full btn-glass py-3 font-bold flex items-center justify-center gap-2 active:scale-95"
            >
              <Plus className="w-4 h-4" /> Nueva Venta
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function VentasPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-8 h-8 border-2 border-rm-blue border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <VentasContent />
    </Suspense>
  );
}
