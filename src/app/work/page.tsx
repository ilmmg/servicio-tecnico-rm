"use client";

import { useState } from "react";
import {
  Search,
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  ESTADO_ORDEN_LABELS,
  ESTADO_ORDEN_COLORS,
  formatCurrency,
  formatDate,
  formatDateTime,
  isValidUuid,
} from "@/lib/utils";
import type { PublicOrdenResult } from "@/lib/types";
import Link from "next/link";
import Image from "next/image";
import ThemeToggleButton from "@/components/ThemeToggleButton";

export default function PublicWorkStatus() {
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [searchId, setSearchId] = useState("");
  const [result, setResult] = useState<PublicOrdenResult | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [invalidFormat, setInvalidFormat] = useState(false);
  const [pasteFeedback, setPasteFeedback] = useState("");

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchId.trim();
    if (!trimmed) return;

    setPasteFeedback("");
    setHasSearched(true);
    setResult(null);

    if (!isValidUuid(trimmed)) {
      setInvalidFormat(true);
      return;
    }

    setInvalidFormat(false);
    setLoading(true);

    try {
      const { data, error } = await supabase.rpc("get_order_by_token_public", {
        p_token: trimmed,
      });
      if (error || !data) {
        setResult(null);
      } else {
        setResult(data as PublicOrdenResult);
      }
    } catch {
      setResult(null);
    }

    setLoading(false);
  };

  const handlePaste = async () => {
    setPasteFeedback("");
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setSearchId(text.trim());
      } else {
        setPasteFeedback("El portapapeles está vacío. Pegalo manteniendo presionado el campo.");
      }
    } catch {
      setPasteFeedback("No pudimos leer el portapapeles automáticamente. Pegalo manteniendo presionado el campo.");
    }
  };

  const orden = result?.orden;
  const historial = result?.historial || [];
  const trackingSlug = orden?.public_token || orden?.id;

  return (
    <div className="min-h-screen bg-rm-black text-rm-text p-4 sm:p-6">
      <div className="max-w-2xl mx-auto space-y-6 sm:space-y-8 pt-4 sm:pt-6 pb-16">
        <header className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-rm-text-muted hover:text-rm-text transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Volver al inicio
          </Link>
          <div className="flex items-center gap-1.5">
            <Link href="/" className="flex items-center">
              <Image
                src="/images/logo-rm.png"
                alt="RM Servicio Técnico"
                width={120}
                height={32}
                className="object-contain h-8 w-auto"
              />
            </Link>
            <ThemeToggleButton className="p-2 rounded-lg text-rm-text-muted hover:text-rm-blue transition-colors" />
          </div>
        </header>

        <main className="space-y-6 sm:space-y-8">
        <div className="text-center space-y-2.5 sm:space-y-3">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Seguimiento de Reparación
          </h1>
          <p className="text-sm sm:text-base text-rm-text-muted">
            Pegá el código de seguimiento que te enviamos por WhatsApp para ver el estado actual de tu equipo.
          </p>
        </div>

        <div className="space-y-2">
          <form
            onSubmit={handleSearch}
            className="bg-rm-card p-2 rounded-2xl flex flex-col sm:flex-row gap-2 border border-rm-border shadow-sm focus-within:ring-2 focus-within:ring-rm-blue"
          >
            <div className="relative flex-1 flex items-center">
              <label htmlFor="tracking-code" className="sr-only">
                Código de seguimiento
              </label>
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-rm-text-muted pointer-events-none" />
              <input
                id="tracking-code"
                type="text"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Pegá tu código..."
                className="w-full min-h-[48px] bg-transparent border-none py-3 pl-11 pr-20 text-rm-text focus:ring-0 focus:outline-none placeholder:text-rm-text-muted font-mono text-base"
              />
              <button
                type="button"
                onClick={() => void handlePaste()}
                className="absolute right-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rm-surface border border-rm-border hover:border-rm-text-muted text-rm-text-muted hover:text-white transition-colors"
              >
                Pegar
              </button>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] w-full sm:w-auto bg-rm-blue disabled:opacity-50 hover:bg-rm-blue-dark text-white font-bold px-6 sm:px-8 rounded-xl transition-colors active:scale-[0.98]"
            >
              {loading ? "Buscando..." : "Buscar"}
            </button>
          </form>

          {pasteFeedback ? (
            <p role="status" aria-live="polite" className="text-xs text-amber-800 dark:text-amber-300 px-2">
              {pasteFeedback}
            </p>
          ) : null}
        </div>

        <div aria-live="polite">
          {hasSearched && !loading && !orden && (
            <div className="liquid-glass p-8 rounded-2xl text-center space-y-2">
              <AlertCircle className="w-12 h-12 text-red-600 dark:text-red-400 mx-auto mb-2" />
              <h2 className="text-xl font-bold text-white">
                {invalidFormat ? "Formato de código inválido" : "No encontramos esa orden"}
              </h2>
              <p className="text-rm-text-muted text-sm">
                {invalidFormat
                  ? "Pegá el código completo (o abrí directamente el link que te enviamos por WhatsApp)."
                  : "Verificá que el código sea correcto e intentá de nuevo."}
              </p>
            </div>
          )}
        </div>

        {orden && (
          <div className="space-y-6">
            <div className="liquid-glass rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-blue-100 text-blue-900 border border-blue-300 dark:bg-rm-blue/15 dark:text-blue-300 dark:border-rm-blue/30">
                    {orden.numero_orden ? `Orden #${orden.numero_orden}` : `Orden ${orden.id.slice(0, 8)}`}
                  </span>
                  <h2 className="text-3xl font-extrabold mt-2 text-white">{orden.equipo}</h2>
                  {(orden.marca || orden.modelo) && (
                    <p className="text-rm-text-muted font-medium">
                      {[orden.marca, orden.modelo].filter(Boolean).join(" ")}
                    </p>
                  )}
                </div>
                <div className="sm:text-right">
                  <p className="text-xs text-rm-text-muted uppercase font-bold mb-1">Estado actual</p>
                  <span
                    className={`inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                      ESTADO_ORDEN_COLORS[orden.estado] || "bg-rm-surface text-rm-text-muted border-rm-border"
                    }`}
                  >
                    {ESTADO_ORDEN_LABELS[orden.estado] || orden.estado}
                  </span>
                </div>
              </div>

              {(orden.diagnostico || (orden.presupuesto ?? 0) > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-rm-border">
                  {orden.diagnostico ? (
                    <div>
                      <p className="text-xs text-rm-text-muted uppercase font-bold mb-1">Diagnóstico</p>
                      <p className="text-sm text-white">{orden.diagnostico}</p>
                    </div>
                  ) : null}
                  {orden.presupuesto && orden.presupuesto > 0 ? (
                    <div>
                      <p className="text-xs text-rm-text-muted uppercase font-bold mb-1">Presupuesto</p>
                      <p className="text-lg font-extrabold font-mono text-white">
                        {formatCurrency(orden.presupuesto)}
                      </p>
                    </div>
                  ) : null}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-rm-border text-xs text-rm-text-muted">
                <div className="flex flex-wrap gap-4">
                  {orden.fecha_ingreso ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-rm-blue" /> Ingreso: {formatDate(orden.fecha_ingreso)}
                    </span>
                  ) : null}
                  {orden.garantia_hasta ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" /> Garantía: {formatDate(orden.garantia_hasta)}
                    </span>
                  ) : null}
                </div>
                {trackingSlug ? (
                  <Link
                    href={`/orden/${trackingSlug}`}
                    className="inline-flex items-center gap-1.5 text-rm-blue hover:underline font-semibold"
                  >
                    Abrir enlace directo <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                ) : null}
              </div>
            </div>

            {historial.length > 0 && (
              <div className="liquid-glass rounded-2xl p-6 sm:p-8">
                <h3 className="text-sm font-bold text-rm-text-muted uppercase tracking-wider mb-4">Historial</h3>
                <div className="space-y-1">
                  {historial.map((h, i) => (
                    <div key={h.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1.5 ${
                            i === historial.length - 1 ? "bg-rm-blue" : "bg-rm-border"
                          }`}
                        />
                        {i < historial.length - 1 && <div className="w-px flex-1 bg-rm-border my-1" />}
                      </div>
                      <div className="pb-3 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                              ESTADO_ORDEN_COLORS[h.estado_nuevo] || "bg-rm-surface text-rm-text-muted border-rm-border"
                            }`}
                          >
                            {ESTADO_ORDEN_LABELS[h.estado_nuevo] || h.estado_nuevo}
                          </span>
                          <span className="text-xs text-rm-text-muted">{formatDateTime(h.fecha)}</span>
                        </div>
                        {h.nota ? <p className="text-xs text-rm-text-muted mt-1">{h.nota}</p> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        </main>
      </div>
    </div>
  );
}
