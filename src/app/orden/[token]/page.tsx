import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  AlertCircle,
  MessageCircle,
  ShieldCheck,
  Calendar,
  Wrench,
  MapPin,
} from "lucide-react";
import ThemeToggleButton from "@/components/ThemeToggleButton";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  ESTADO_ORDEN_LABELS,
  ESTADO_ORDEN_COLORS,
  formatCurrency,
  formatDate,
  formatDateTime,
  isValidUuid,
} from "@/lib/utils";
import type { PublicOrdenResult } from "@/lib/types";

export const dynamic = "force-dynamic";

type OrdenPublicPageProps = {
  params: Promise<{ token: string }>;
};

export default async function OrdenPublicPage({ params }: OrdenPublicPageProps) {
  const { token } = await params;
  const trimmedToken = token?.trim() || "";

  let data: PublicOrdenResult | null = null;

  if (isValidUuid(trimmedToken)) {
    const supabase = await createServerSupabaseClient();
    const { data: rpcData, error } = await supabase.rpc("get_order_by_token_public", {
      p_token: trimmedToken,
    });
    if (!error && rpcData) {
      data = rpcData as PublicOrdenResult;
    }
  }

  const orden = data?.orden;
  const historial = data?.historial || [];
  const orderLabel = orden?.numero_orden ? `Orden #${orden.numero_orden}` : "Seguimiento de orden";
  const waMessage = orden
    ? `Hola RM Servicio Técnico, consulto por mi ${orden.equipo} (${orderLabel}).`
    : "Hola RM Servicio Técnico, tengo una consulta sobre mi reparación.";
  const waHref = `https://wa.me/5491149723221?text=${encodeURIComponent(waMessage)}`;

  return (
    <div className="min-h-screen bg-rm-black text-rm-text p-4 sm:p-6">
      <div className="max-w-2xl mx-auto space-y-6 sm:space-y-8 pt-4 sm:pt-6 pb-16">
        <header className="flex items-center justify-between">
          <Link
            href="/work"
            className="inline-flex items-center gap-2 text-sm text-rm-text-muted hover:text-rm-text transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Buscar otra orden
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

        <main>
        {!orden ? (
          <div className="liquid-glass rounded-2xl p-8 text-center space-y-4">
            <AlertCircle className="w-12 h-12 text-red-600 dark:text-red-400 mx-auto" />
            <h1 className="text-2xl font-extrabold text-white">No encontramos esa orden</h1>
            <p className="text-sm text-rm-text-muted max-w-md mx-auto">
              Verificá que el enlace de seguimiento esté completo o consultanos directo por WhatsApp.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold px-6 py-3 rounded-xl text-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4" /> Consultar por WhatsApp
              </a>
              <Link href="/" className="btn-pill-outline px-6 py-3 text-sm">
                Ir al inicio
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="liquid-glass rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-blue-100 text-blue-900 border border-blue-300 dark:bg-rm-blue/15 dark:text-blue-300 dark:border-rm-blue/30">
                      {orderLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-rm-surface border border-rm-border text-rm-text-muted">
                      {orden.modalidad === "domicilio" ? (
                        <MapPin className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                      ) : (
                        <Wrench className="w-3 h-3 text-rm-blue" />
                      )}
                      {orden.modalidad === "domicilio" ? "Domicilio" : "Taller"}
                    </span>
                  </div>
                  <h1 className="text-3xl font-extrabold text-white">{orden.equipo}</h1>
                  {(orden.marca || orden.modelo) && (
                    <p className="text-rm-text-muted font-medium">
                      {[orden.marca, orden.modelo].filter(Boolean).join(" ")}
                    </p>
                  )}
                </div>

                <div className="sm:text-right">
                  <p className="text-xs text-rm-text-muted uppercase font-bold mb-1.5">Estado actual</p>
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
                      <p className="text-xs text-rm-text-muted uppercase font-bold mb-1">Diagnóstico técnico</p>
                      <p className="text-sm text-white leading-relaxed">{orden.diagnostico}</p>
                    </div>
                  ) : null}
                  {orden.presupuesto && orden.presupuesto > 0 ? (
                    <div>
                      <p className="text-xs text-rm-text-muted uppercase font-bold mb-1">Presupuesto</p>
                      <p className="text-xl font-extrabold font-mono text-white">
                        {formatCurrency(orden.presupuesto)}
                      </p>
                      <p className="text-xs text-orange-700 dark:text-orange-400 mt-0.5 font-medium">10% OFF abonando en efectivo</p>
                    </div>
                  ) : null}
                </div>
              )}

              {(orden.fecha_ingreso || orden.fecha_estimada || orden.garantia_hasta) && (
                <div className="flex flex-wrap gap-4 pt-4 border-t border-rm-border text-xs text-rm-text-muted">
                  {orden.fecha_ingreso ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-rm-blue" /> Ingreso: {formatDate(orden.fecha_ingreso)}
                    </span>
                  ) : null}
                  {orden.fecha_estimada ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" /> Estimada: {formatDate(orden.fecha_estimada)}
                    </span>
                  ) : null}
                  {orden.garantia_hasta ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" /> Garantía hasta: {formatDate(orden.garantia_hasta)}
                    </span>
                  ) : null}
                </div>
              )}
            </div>

            {historial.length > 0 && (
              <div className="liquid-glass rounded-2xl p-6 sm:p-8">
                <h2 className="text-sm font-bold text-rm-text-muted uppercase tracking-wider mb-5">
                  Historial de seguimiento
                </h2>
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
                      <div className="pb-4 min-w-0">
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
                        {h.nota ? <p className="text-sm text-rm-text-muted mt-1.5">{h.nota}</p> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-center pt-2">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2.5 bg-green-600 hover:bg-green-700 text-white font-bold px-8 py-3.5 rounded-xl transition-colors text-sm active:scale-[0.98]"
              >
                <MessageCircle className="w-5 h-5" />
                Consultar por WhatsApp (11 4972-3221)
              </a>
            </div>
          </div>
        )}
        </main>
      </div>
    </div>
  );
}
