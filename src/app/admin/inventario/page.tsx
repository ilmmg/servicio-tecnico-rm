"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Package,
  DollarSign,
  TrendingUp,
  Calculator,
  Store,
  X,
  ChevronDown,
  ChevronUp,
  ChevronRight,
} from "lucide-react";
import { useInventory } from "@/lib/hooks/useInventory";
import { useSettings } from "@/lib/hooks/useSettings";
import {
  CATEGORIA_LABELS,
  ESTADO_PRODUCTO_LABELS,
  ESTADO_PRODUCTO_COLORS,
  formatCurrency,
  formatUSD,
} from "@/lib/utils";
import type { Producto, Categoria, EstadoProducto } from "@/lib/types";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";

const EMPTY_FORM = {
  nombre: "",
  categoria: "heladera" as Categoria,
  estado: "nuevo" as EstadoProducto,
  precio: 0,
  costoUSD: 0,
  costoPesos: 0,
  cantidad: 1,
  ubicacion: "",
  notas: "",
  publicadoEnML: false,
  linkML: "",
  imagen: "",
};

function InventarioContent() {
  const searchParams = useSearchParams();
  const { productos, loaded, addProducto, updateProducto, deleteProducto } = useInventory();
  const { settings, loaded: settingsLoaded, updateCotizacion, updateMargenGlobal } = useSettings();

  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>(() =>
    searchParams.get("filtro") === "stock_bajo" ? "stock_bajo" : "all"
  );
  const [dolarDraft, setDolarDraft] = useState<string | null>(null);
  const [margenDraft, setMargenDraft] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (searchParams.has("filtro")) {
      window.history.replaceState(null, "", "/admin/inventario");
    }
  }, [searchParams]);

  const countsByCat = useMemo(() => {
    const counts: Record<string, number> = { all: productos.length, stock_bajo: 0 };
    for (const key of Object.keys(CATEGORIA_LABELS)) {
      counts[key] = 0;
    }
    for (const p of productos) {
      counts[p.categoria] = (counts[p.categoria] || 0) + 1;
      if (p.cantidad <= 1) counts.stock_bajo += 1;
    }
    return counts;
  }, [productos]);

  const trimmedSearch = search.trim();
  const filtered = useMemo(() => {
    const s = trimmedSearch.toLowerCase();
    return productos.filter((p) => {
      const matchesSearch =
        !s || p.nombre.toLowerCase().includes(s) || p.ubicacion.toLowerCase().includes(s);
      if (!matchesSearch) return false;
      if (filterCat === "all") return true;
      if (filterCat === "stock_bajo") return p.cantidad <= 1;
      return p.categoria === filterCat;
    });
  }, [productos, trimmedSearch, filterCat]);

  const costoTotalActual = Math.max(
    form.costoPesos || 0,
    (form.costoUSD || 0) * settings.cotizacionDolar
  );
  const margenActual =
    form.precio > 0 && costoTotalActual > 0
      ? Math.round((form.precio / costoTotalActual - 1) * 100)
      : 0;

  if (!loaded || !settingsLoaded) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-rm-blue border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const commitDolar = () => {
    if (dolarDraft === null) return;
    const parsed = Number(dolarDraft);
    setDolarDraft(null);
    if (Number.isFinite(parsed) && parsed > 0 && parsed !== settings.cotizacionDolar) {
      void updateCotizacion(parsed);
    }
  };

  const commitMargen = () => {
    if (margenDraft === null) return;
    const parsed = Number(margenDraft);
    setMargenDraft(null);
    if (Number.isFinite(parsed) && parsed > 0 && parsed !== settings.margenGlobal) {
      void updateMargenGlobal(parsed);
    }
  };

  const openNew = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowMoreFields(false);
    setShowModal(true);
  };

  const openEdit = (p: Producto) => {
    setForm({
      nombre: p.nombre,
      categoria: p.categoria,
      estado: p.estado,
      precio: p.precio,
      costoUSD: p.costoUSD,
      costoPesos: p.costoPesos,
      cantidad: p.cantidad,
      ubicacion: p.ubicacion,
      notas: p.notas,
      publicadoEnML: p.publicadoEnML || false,
      linkML: p.linkML || "",
      imagen: p.imagen || "",
    });
    setEditingId(p.id);
    setShowMoreFields(Boolean(p.ubicacion || p.imagen || p.notas || p.publicadoEnML));
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = { ...form };
    if (!data.publicadoEnML) data.linkML = "";
    if (editingId) {
      await updateProducto(editingId, data);
    } else {
      await addProducto(data);
    }
    setShowModal(false);
    setEditingId(null);
  };

  const hasFilters = Boolean(trimmedSearch) || filterCat !== "all";
  const ic = "admin-input";
  const lc = "block text-sm font-semibold text-rm-text-muted mb-1.5";

  const categoryPills = [
    { key: "all", label: "Todas", count: countsByCat.all ?? 0 },
    { key: "stock_bajo", label: "Stock bajo", count: countsByCat.stock_bajo ?? 0 },
    ...Object.entries(CATEGORIA_LABELS).map(([k, v]) => ({
      key: k,
      label: v,
      count: countsByCat[k] ?? 0,
    })),
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Inventario</h1>
          <p className="text-rm-text-muted mt-0.5 text-sm">
            {productos.length} productos registrados
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="hidden lg:flex btn-pill-blue items-center gap-2 px-5 py-3 text-sm justify-center active:scale-95 transition-transform"
        >
          <Plus className="w-4 h-4" /> Nuevo Producto
        </button>
      </div>

      {/* Info Bar (Dólar & Margen) */}
      <div className="liquid-glass-subtle rounded-2xl px-4 sm:px-5 py-3.5 grid grid-cols-2 sm:flex sm:items-center gap-3 sm:gap-6">
        <div className="flex items-center justify-between sm:justify-start gap-2 text-sm">
          <label
            htmlFor="inv-dolar"
            className="flex items-center gap-1.5 text-rm-text-muted font-semibold shrink-0"
          >
            <DollarSign className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            Dólar
          </label>
          <div className="flex items-center bg-rm-card border border-rm-border rounded-lg px-2.5 min-h-[40px]">
            <span className="text-rm-text-muted mr-1 text-sm">$</span>
            <input
              id="inv-dolar"
              type="number"
              inputMode="numeric"
              min="1"
              value={dolarDraft !== null ? dolarDraft : String(settings.cotizacionDolar || "")}
              onChange={(e) => setDolarDraft(e.target.value)}
              onBlur={commitDolar}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitDolar();
                  e.currentTarget.blur();
                }
              }}
              className="bg-transparent w-20 text-base text-white font-bold focus:outline-none"
            />
          </div>
        </div>
        <div className="hidden sm:block w-px h-5 bg-rm-border" />
        <div className="flex items-center justify-between sm:justify-start gap-2 text-sm">
          <label
            htmlFor="inv-margen"
            className="flex items-center gap-1.5 text-rm-text-muted font-semibold shrink-0"
          >
            <TrendingUp className="w-4 h-4 text-rm-blue" />
            Margen
          </label>
          <div className="flex items-center bg-rm-card border border-rm-border rounded-lg px-2.5 min-h-[40px]">
            <input
              id="inv-margen"
              type="number"
              inputMode="numeric"
              min="1"
              value={margenDraft !== null ? margenDraft : String(settings.margenGlobal || "")}
              onChange={(e) => setMargenDraft(e.target.value)}
              onBlur={commitMargen}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitMargen();
                  e.currentTarget.blur();
                }
              }}
              className="bg-transparent w-12 text-base text-white font-bold focus:outline-none text-right"
            />
            <span className="text-rm-text-muted ml-1 text-sm">%</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Pills */}
      <div className="space-y-3">
        <div className="relative">
          <label htmlFor="inv-search" className="sr-only">
            Buscar producto por nombre o ubicación
          </label>
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-rm-text-muted pointer-events-none" />
          <input
            id="inv-search"
            type="text"
            placeholder="Buscar nombre o ubicación..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${ic} pl-11 ${search ? "pr-11" : ""}`}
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

        <div
          className="flex gap-2 overflow-x-auto no-scrollbar pb-1"
          role="group"
          aria-label="Filtrar por categoría o stock"
        >
          {categoryPills.map((pill) => {
            const active = filterCat === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterCat(pill.key)}
                className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold border transition-all active:scale-95 ${
                  active
                    ? "bg-rm-blue text-white border-rm-blue"
                    : "bg-rm-card text-rm-text-muted border-rm-border hover:text-white"
                }`}
              >
                {pill.label} ({pill.count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Product List */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-rm-text-muted text-center">
          <Package className="w-14 h-14 mb-4 opacity-30" />
          <p className="text-lg font-medium text-white">
            {hasFilters ? "No hay productos con ese filtro" : "No hay productos"}
          </p>
          <p className="text-sm text-rm-text-muted mb-5">
            {hasFilters
              ? "Probá limpiar los filtros o buscar otro término"
              : "Agregá un producto para empezar"}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFilterCat("all");
              }}
              className="btn-glass px-5 py-2.5 text-sm active:scale-95"
            >
              Limpiar filtros
            </button>
          ) : (
            <button
              type="button"
              onClick={openNew}
              className="btn-pill-blue flex items-center gap-2 px-6 py-3 text-sm active:scale-95"
            >
              <Plus className="w-4 h-4" /> Nuevo Producto
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="sm:hidden space-y-3">
            {filtered.map((p) => {
              const costoBase = Math.max(
                p.costoPesos || 0,
                (p.costoUSD || 0) * settings.cotizacionDolar
              );
              const g =
                p.precio > 0 && costoBase > 0
                  ? Math.round(((p.precio - costoBase) / costoBase) * 100)
                  : 0;
              return (
                <div
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Editar ${p.nombre}`}
                  onClick={() => openEdit(p)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openEdit(p);
                    }
                  }}
                  className="liquid-glass rounded-xl p-4 cursor-pointer active:scale-[0.99] transition-transform"
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-white text-sm truncate flex items-center gap-1.5">
                        <span className="truncate">{p.nombre}</span>
                        {p.publicadoEnML && (
                          <span className="bg-amber-200 text-amber-950 border border-amber-300 dark:bg-[#FFE600]/20 dark:text-[#FFE600] dark:border-[#FFE600]/30 text-xs px-1.5 py-0.5 rounded font-bold shrink-0">
                            ML
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-rm-text-muted mt-0.5 truncate">
                        {CATEGORIA_LABELS[p.categoria]}
                        {p.ubicacion ? ` · ${p.ubicacion}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <StatusBadge
                        label={ESTADO_PRODUCTO_LABELS[p.estado]}
                        colorClasses={ESTADO_PRODUCTO_COLORS[p.estado]}
                      />
                      <ChevronRight className="w-4 h-4 text-rm-text-muted" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs mt-3 pt-3 border-t border-rm-border">
                    {p.costoUSD > 0 && (
                      <div>
                        <span className="text-rm-text-muted">USD </span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-mono font-semibold">
                          {formatUSD(p.costoUSD)}
                        </span>
                      </div>
                    )}
                    <div>
                      <span className="text-rm-text-muted">Venta </span>
                      <span className="text-white font-bold font-mono">
                        {formatCurrency(p.precio)}
                      </span>
                      {g > 0 && (
                        <span
                          className={`ml-1 font-semibold ${
                            g >= settings.margenGlobal
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-amber-700 dark:text-amber-400"
                          }`}
                        >
                          +{g}%
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-rm-text-muted">Cant </span>
                      <span
                        className={`font-bold ${
                          p.cantidad <= 1
                            ? "text-red-700 dark:text-red-400"
                            : "text-white"
                        }`}
                      >
                        {p.cantidad}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden sm:block liquid-glass rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-rm-border">
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-rm-text-muted uppercase tracking-wider">
                      Producto
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-rm-text-muted uppercase tracking-wider">
                      Cat.
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-bold text-rm-text-muted uppercase tracking-wider">
                      Estado
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-bold text-rm-text-muted uppercase tracking-wider">
                      USD
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-bold text-rm-text-muted uppercase tracking-wider">
                      Costo $
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-bold text-rm-text-muted uppercase tracking-wider">
                      Venta
                    </th>
                    <th className="px-5 py-3.5 text-center text-xs font-bold text-rm-text-muted uppercase tracking-wider">
                      Cant.
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-bold text-rm-text-muted uppercase tracking-wider">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rm-border">
                  {filtered.map((p) => {
                    const costoBase = Math.max(
                      p.costoPesos || 0,
                      (p.costoUSD || 0) * settings.cotizacionDolar
                    );
                    const g =
                      p.precio > 0 && costoBase > 0
                        ? Math.round(((p.precio - costoBase) / costoBase) * 100)
                        : 0;
                    return (
                      <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-white text-sm flex items-center gap-2">
                            {p.nombre}
                            {p.publicadoEnML && (
                              <span className="bg-amber-200 text-amber-950 border border-amber-300 dark:bg-[#FFE600]/20 dark:text-[#FFE600] dark:border-[#FFE600]/30 text-xs px-2 py-0.5 rounded font-bold">
                                ML
                              </span>
                            )}
                          </p>
                          {p.ubicacion && (
                            <p className="text-xs text-rm-text-muted mt-0.5">{p.ubicacion}</p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-rm-text-muted">
                          {CATEGORIA_LABELS[p.categoria]}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge
                            label={ESTADO_PRODUCTO_LABELS[p.estado]}
                            colorClasses={ESTADO_PRODUCTO_COLORS[p.estado]}
                          />
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          {p.costoUSD > 0 ? (
                            formatUSD(p.costoUSD)
                          ) : (
                            <span className="text-rm-text-muted">&mdash;</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs text-rm-text-muted">
                          {p.costoPesos > 0 ? (
                            formatCurrency(p.costoPesos)
                          ) : (
                            <span className="text-rm-text-muted">&mdash;</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <p className="font-mono text-xs font-bold text-white">
                            {formatCurrency(p.precio)}
                          </p>
                          {g > 0 && (
                            <p
                              className={`text-xs mt-0.5 font-semibold ${
                                g >= settings.margenGlobal
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-amber-700 dark:text-amber-400"
                              }`}
                            >
                              +{g}%
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <span
                            className={`text-sm font-bold ${
                              p.cantidad <= 1
                                ? "text-red-700 dark:text-red-400"
                                : "text-white"
                            }`}
                          >
                            {p.cantidad}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              aria-label={`Editar ${p.nombre}`}
                              className="p-2 rounded-lg text-rm-text-muted hover:text-rm-blue hover:bg-rm-blue/10 transition-all"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirm(p.id)}
                              aria-label={`Eliminar ${p.nombre}`}
                              className="p-2 rounded-lg text-rm-text-muted hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Mobile Floating Action Button */}
      <button
        type="button"
        onClick={openNew}
        aria-label="Nuevo producto"
        className="lg:hidden fixed bottom-20 right-4 z-20 w-14 h-14 rounded-full bg-rm-blue hover:bg-rm-blue-dark text-white shadow-lg flex items-center justify-center active:scale-95 transition-transform"
      >
        <Plus className="w-7 h-7" />
      </button>

      {/* PRODUCT MODAL */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? "Editar Producto" : "Nuevo Producto"}
      >
        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
          <div>
            <label htmlFor="prod-nombre" className={lc}>
              Nombre *
            </label>
            <input
              id="prod-nombre"
              type="text"
              required
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              className={ic}
              placeholder="Ej: Bimetal heladera universal"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label htmlFor="prod-categoria" className={lc}>
                Categoría
              </label>
              <select
                id="prod-categoria"
                value={form.categoria}
                onChange={(e) => setForm({ ...form, categoria: e.target.value as Categoria })}
                className={ic}
              >
                {Object.entries(CATEGORIA_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prod-estado" className={lc}>
                Estado
              </label>
              <select
                id="prod-estado"
                value={form.estado}
                onChange={(e) => setForm({ ...form, estado: e.target.value as EstadoProducto })}
                className={ic}
              >
                {Object.entries(ESTADO_PRODUCTO_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="liquid-glass-subtle rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span className="text-sm font-bold text-white">Costos de compra</span>
              <span className="text-xs text-rm-text-muted ml-auto">
                Dólar: {formatCurrency(settings.cotizacionDolar)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-costo-usd" className={lc}>
                  Costo USD
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-700 dark:text-emerald-400 text-xs font-bold">
                    U$D
                  </span>
                  <input
                    id="prod-costo-usd"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={form.costoUSD || ""}
                    onChange={(e) => setForm({ ...form, costoUSD: Number(e.target.value) })}
                    className={`${ic} pl-12`}
                    placeholder="0.00"
                  />
                </div>
                {form.costoUSD > 0 && (
                  <p className="text-xs text-rm-text-muted mt-1">
                    = {formatCurrency(form.costoUSD * settings.cotizacionDolar)}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="prod-costo-pesos" className={lc}>
                  Costo Pesos
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-rm-text-muted text-xs font-bold">
                    $
                  </span>
                  <input
                    id="prod-costo-pesos"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={form.costoPesos || ""}
                    onChange={(e) => setForm({ ...form, costoPesos: Number(e.target.value) })}
                    className={`${ic} pl-8`}
                    placeholder="0"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="liquid-glass-subtle rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-rm-blue" />
              <span className="text-sm font-bold text-white">Precio de venta</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-margen" className={lc}>
                  Margen (%)
                </label>
                <div className="relative">
                  <input
                    id="prod-margen"
                    type="number"
                    inputMode="numeric"
                    value={margenActual}
                    onChange={(e) => {
                      const m = Number(e.target.value);
                      setForm({ ...form, precio: Math.round(costoTotalActual * (1 + m / 100)) });
                    }}
                    className={`${ic} pr-8`}
                    placeholder="50"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-rm-blue font-bold">
                    %
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      precio: Math.round(costoTotalActual * (1 + settings.margenGlobal / 100)),
                    })
                  }
                  className="text-xs font-semibold text-rm-blue hover:underline mt-1.5 block"
                >
                  Usar default ({settings.margenGlobal}%)
                </button>
              </div>
              <div>
                <label htmlFor="prod-precio" className={lc}>
                  Precio final
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-700 dark:text-emerald-400 font-bold">
                    $
                  </span>
                  <input
                    id="prod-precio"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={form.precio || ""}
                    onChange={(e) => setForm({ ...form, precio: Number(e.target.value) })}
                    className={`${ic} pl-8 font-bold`}
                    placeholder="0"
                  />
                </div>
                {form.precio > 0 && (
                  <p
                    className={`text-xs font-semibold mt-1.5 ${
                      margenActual >= settings.margenGlobal
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    Ganancia: {formatCurrency(form.precio - costoTotalActual)}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="prod-cantidad" className={lc}>
              Cantidad en stock
            </label>
            <input
              id="prod-cantidad"
              type="number"
              inputMode="numeric"
              min="0"
              value={form.cantidad}
              onChange={(e) => setForm({ ...form, cantidad: Number(e.target.value) })}
              className={ic}
            />
          </div>

          <button
            type="button"
            aria-expanded={showMoreFields}
            onClick={() => setShowMoreFields((prev) => !prev)}
            className="w-full btn-glass flex items-center justify-between px-4 py-3 text-sm text-rm-text-muted hover:text-white transition-colors"
          >
            <span>Más datos (ubicación, notas, MercadoLibre)</span>
            {showMoreFields ? (
              <ChevronUp className="w-4 h-4 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" />
            )}
          </button>

          {showMoreFields && (
            <div className="space-y-4 pt-1">
              <div>
                <label htmlFor="prod-ubicacion" className={lc}>
                  Ubicación
                </label>
                <input
                  id="prod-ubicacion"
                  type="text"
                  value={form.ubicacion}
                  onChange={(e) => setForm({ ...form, ubicacion: e.target.value })}
                  className={ic}
                  placeholder="Ej: Estante A"
                />
              </div>

              <div>
                <label htmlFor="prod-imagen" className={lc}>
                  URL de imagen
                </label>
                <input
                  id="prod-imagen"
                  type="url"
                  value={form.imagen || ""}
                  onChange={(e) => setForm({ ...form, imagen: e.target.value })}
                  className={ic}
                  placeholder="https://..."
                />
              </div>

              <div>
                <label htmlFor="prod-notas" className={lc}>
                  Notas
                </label>
                <textarea
                  id="prod-notas"
                  rows={2}
                  value={form.notas}
                  onChange={(e) => setForm({ ...form, notas: e.target.value })}
                  className={`${ic} resize-none`}
                  placeholder="Observaciones..."
                />
              </div>

              <div className="liquid-glass-subtle rounded-xl p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-100 border border-amber-300 dark:bg-[#FFE600]/10 dark:border-[#FFE600]/20 rounded-lg">
                      <Store className="w-5 h-5 text-amber-800 dark:text-[#FFE600]" />
                    </div>
                    <div>
                      <label htmlFor="prod-ml-toggle" className="text-white font-bold text-sm block cursor-pointer">
                        MercadoLibre
                      </label>
                      <p className="text-rm-text-muted text-xs">Vincular publicación</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      id="prod-ml-toggle"
                      type="checkbox"
                      className="sr-only peer"
                      checked={form.publicadoEnML || false}
                      onChange={(e) => setForm({ ...form, publicadoEnML: e.target.checked })}
                    />
                    <div className="w-11 h-6 bg-slate-300 dark:bg-white/10 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-400 dark:peer-checked:bg-[#FFE600]" />
                  </label>
                </div>
                {form.publicadoEnML && (
                  <div className="mt-3 pt-3 border-t border-rm-border">
                    <label htmlFor="prod-ml-link" className={lc}>
                      Enlace MercadoLibre
                    </label>
                    <input
                      id="prod-ml-link"
                      type="url"
                      value={form.linkML || ""}
                      onChange={(e) => setForm({ ...form, linkML: e.target.value })}
                      className={ic}
                      placeholder="https://articulo.mercadolibre.com.ar/MLA-..."
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2.5 pt-2">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex-1 btn-glass px-5 py-3 text-sm active:scale-95 transition-transform"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 btn-pill-blue px-5 py-3 text-sm active:scale-95 transition-transform"
              >
                {editingId ? "Guardar" : "Agregar"}
              </button>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  const targetId = editingId;
                  setShowModal(false);
                  setEditingId(null);
                  setDeleteConfirm(targetId);
                }}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-xs font-bold text-red-800 bg-red-100 border border-red-300 hover:bg-red-200/80 dark:text-red-400 dark:bg-red-500/10 dark:border-red-500/20 dark:hover:bg-red-500/20 transition-colors active:scale-95"
              >
                <Trash2 className="w-4 h-4" /> Eliminar producto
              </button>
            )}
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        title="Confirmar eliminación"
        maxWidth="max-w-md"
      >
        <p className="text-rm-text-muted mb-6">
          ¿Eliminar este producto? Esta acción no se puede deshacer.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setDeleteConfirm(null)}
            className="flex-1 btn-glass px-5 py-3 text-sm active:scale-95"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              if (deleteConfirm) {
                void deleteProducto(deleteConfirm);
                setDeleteConfirm(null);
              }
            }}
            className="flex-1 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold transition-all text-sm active:scale-95"
          >
            Eliminar
          </button>
        </div>
      </Modal>
    </div>
  );
}

export default function InventarioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-8 h-8 border-2 border-rm-blue border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <InventarioContent />
    </Suspense>
  );
}
