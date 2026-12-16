"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ClipboardList,
  ArrowRightCircle,
  Clock,
  Undo2,
  MessageCircle,
  Copy,
  MapPin,
  Wrench,
  ShieldCheck,
  Camera,
  ImagePlus,
  X,
  Loader2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Receipt,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { useOrders } from "@/lib/hooks/useOrders";
import { useSales } from "@/lib/hooks/useSales";
import {
  ESTADO_ORDEN_LABELS,
  ESTADO_ORDEN_COLORS,
  formatDate,
  formatDateTime,
  formatCurrency,
  normalizeArgentinaPhone,
  buildWhatsAppUrl,
  buildOrderWhatsAppMessage,
} from "@/lib/utils";
import { MAX_ORDER_PHOTOS } from "@/lib/imageCompression";
import type { OrdenTrabajo, EstadoOrden, ModalidadServicio, MetodoPago } from "@/lib/types";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";
import OrderPhotosGallery from "../components/OrderPhotosGallery";

type PendingPhoto = {
  id: string;
  file: File;
  previewUrl: string;
};

const QUICK_EQUIPMENT_CHIPS = [
  "Heladera",
  "Lavarropas",
  "Freezer",
  "Aire acondicionado",
  "Microondas",
  "Plaqueta Inverter",
];

const EMPTY_FORM = {
  modalidad: "taller" as ModalidadServicio,
  clienteNombre: "",
  clienteTelefono: "",
  clienteDireccion: "",
  equipo: "",
  marca: "",
  modelo: "",
  accesorios: "",
  problemaReportado: "",
  diagnostico: "",
  estado: "recibido" as EstadoOrden,
  fechaIngreso: new Date().toISOString().split("T")[0],
  fechaEstimada: "",
  garantiaHasta: "",
  presupuesto: 0,
};

const ESTADO_FLOW: EstadoOrden[] = [
  "recibido",
  "en_diagnostico",
  "presupuestado",
  "aprobado",
  "en_reparacion",
  "listo",
  "entregado",
];

function getTrackingUrl(orden: OrdenTrabajo): string {
  const token = orden.publicToken || orden.id;
  if (typeof window === "undefined") return `/orden/${token}`;
  return `${window.location.origin}/orden/${token}`;
}

function addDaysIsoDate(days: number): string {
  if (days <= 0) return "";
  const d = new Date();
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const POR_REVISAR_ESTADOS = new Set<EstadoOrden>(["recibido", "en_diagnostico"]);
const EN_CURSO_ESTADOS = new Set<EstadoOrden>(["presupuestado", "aprobado", "en_reparacion"]);
const CERRADAS_ESTADOS = new Set<EstadoOrden>(["entregado", "rechazado"]);

function OrdenesContent() {
  const searchParams = useSearchParams();
  const {
    ordenes,
    loaded,
    addOrden,
    updateOrden,
    changeEstado,
    transitionOrden,
    deleteOrden,
    uploadOrderPhotos,
    removeOrderPhoto,
    getSignedPhotoUrls,
    logManualNotification,
  } = useOrders();
  const { addVenta } = useSales();

  const [search, setSearch] = useState("");
  const [filterEstado, setFilterEstado] = useState<string>("all");
  const [showModal, setShowModal] = useState(() => searchParams.get("nueva") === "1");
  const [detailId, setDetailId] = useState<string | null>(() => searchParams.get("orden"));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [estadoNota, setEstadoNota] = useState("");
  const [noteModalData, setNoteModalData] = useState<{ orden: OrdenTrabajo; newState: EstadoOrden } | null>(null);

  // Quick Quote ("Presupuestar") state
  const [quoteModalOrder, setQuoteModalOrder] = useState<OrdenTrabajo | null>(null);
  const [quoteDiagnostico, setQuoteDiagnostico] = useState("");
  const [quoteMonto, setQuoteMonto] = useState("");
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);

  // Quick Deliver ("Entregar y Cobrar") state
  const [deliverModalOrder, setDeliverModalOrder] = useState<OrdenTrabajo | null>(null);
  const [deliverMonto, setDeliverMonto] = useState("");
  const [deliverMetodo, setDeliverMetodo] = useState<MetodoPago>("efectivo");
  const [deliverWarrantyDays, setDeliverWarrantyDays] = useState<0 | 30 | 60 | 90>(30);
  const [deliverSubmitting, setDeliverSubmitting] = useState(false);

  const createCameraInputRef = useRef<HTMLInputElement>(null);
  const createGalleryInputRef = useRef<HTMLInputElement>(null);
  const pendingPhotosRef = useRef<PendingPhoto[]>([]);

  useEffect(() => {
    pendingPhotosRef.current = pendingPhotos;
  }, [pendingPhotos]);

  useEffect(() => {
    return () => {
      pendingPhotosRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (searchParams.has("nueva") || searchParams.has("orden")) {
      window.history.replaceState(null, "", "/admin/ordenes");
    }
  }, [searchParams]);

  const countsByGroup = useMemo(() => {
    let activas = 0;
    let porRevisar = 0;
    let enCurso = 0;
    let listo = 0;
    let cerradas = 0;
    for (const o of ordenes) {
      if (!CERRADAS_ESTADOS.has(o.estado)) activas += 1;
      if (POR_REVISAR_ESTADOS.has(o.estado)) porRevisar += 1;
      else if (EN_CURSO_ESTADOS.has(o.estado)) enCurso += 1;
      else if (o.estado === "listo") listo += 1;
      else if (CERRADAS_ESTADOS.has(o.estado)) cerradas += 1;
    }
    return {
      all: ordenes.length,
      activas,
      por_revisar: porRevisar,
      en_curso: enCurso,
      listo,
      cerradas,
    };
  }, [ordenes]);

  const recentCustomers = useMemo(() => {
    const map = new Map<string, { nombre: string; telefono: string; direccion: string }>();
    for (const o of ordenes) {
      const norm = o.clienteTelefonoNorm || normalizeArgentinaPhone(o.clienteTelefono);
      const key = norm || o.clienteNombre.trim().toLowerCase();
      if (!key) continue;
      if (!map.has(key)) {
        map.set(key, {
          nombre: o.clienteNombre,
          telefono: o.clienteTelefono,
          direccion: o.clienteDireccion || "",
        });
      } else if (!map.get(key)!.direccion && o.clienteDireccion) {
        map.get(key)!.direccion = o.clienteDireccion;
      }
    }
    return Array.from(map.values());
  }, [ordenes]);

  const customerSuggestions = useMemo(() => {
    if (editingId) return [];
    const nameQuery = form.clienteNombre.trim().toLowerCase();
    const phoneDigits = form.clienteTelefono.replace(/\D/g, "");
    if (nameQuery.length < 2 && phoneDigits.length < 3) return [];

    return recentCustomers
      .filter((c) => {
        const cName = c.nombre.trim().toLowerCase();
        const cPhone = c.telefono.replace(/\D/g, "");
        const exactAlready =
          cName === nameQuery && c.telefono.trim() === form.clienteTelefono.trim();
        if (exactAlready) return false;
        const nameMatch = nameQuery.length >= 2 && cName.includes(nameQuery);
        const phoneMatch = phoneDigits.length >= 3 && cPhone.includes(phoneDigits);
        return nameMatch || phoneMatch;
      })
      .slice(0, 3);
  }, [editingId, form.clienteNombre, form.clienteTelefono, recentCustomers]);

  if (!loaded) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-rm-blue border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const showDetail = detailId ? ordenes.find((o) => o.id === detailId) || null : null;
  const editingOrder = editingId ? ordenes.find((o) => o.id === editingId) || null : null;

  const clearPendingPhotos = () => {
    pendingPhotos.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setPendingPhotos([]);
  };

  const closeFormModal = () => {
    if (saving) return;
    clearPendingPhotos();
    setShowModal(false);
    setEditingId(null);
  };

  const handleStagePendingPhotos = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const remaining = MAX_ORDER_PHOTOS - pendingPhotos.length;
    if (remaining <= 0) {
      toast.warning(`Máximo ${MAX_ORDER_PHOTOS} fotos por orden`);
      return;
    }

    const accepted = files.slice(0, remaining);
    if (files.length > remaining) {
      toast.warning(`Solo se agregaron ${remaining} foto(s) para no superar el límite de ${MAX_ORDER_PHOTOS}`);
    }

    const staged: PendingPhoto[] = accepted.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPendingPhotos((prev) => [...prev, ...staged]);

    if (createCameraInputRef.current) createCameraInputRef.current.value = "";
    if (createGalleryInputRef.current) createGalleryInputRef.current.value = "";
  };

  const handleRemovePendingPhoto = (photoId: string) => {
    setPendingPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== photoId);
    });
  };

  const filtered = ordenes.filter((o) => {
    const s = search.toLowerCase();
    const matchesSearch =
      o.clienteNombre.toLowerCase().includes(s) ||
      o.clienteTelefono.toLowerCase().includes(s) ||
      o.equipo.toLowerCase().includes(s) ||
      o.marca.toLowerCase().includes(s) ||
      o.id.toLowerCase().includes(s) ||
      (o.numeroOrden ? String(o.numeroOrden).includes(s) : false);

    if (!matchesSearch) return false;
    if (filterEstado === "all") return true;
    if (filterEstado === "activas") return !CERRADAS_ESTADOS.has(o.estado);
    if (filterEstado === "por_revisar") return POR_REVISAR_ESTADOS.has(o.estado);
    if (filterEstado === "en_curso") return EN_CURSO_ESTADOS.has(o.estado);
    if (filterEstado === "listo") return o.estado === "listo";
    if (filterEstado === "cerradas") return CERRADAS_ESTADOS.has(o.estado);
    return o.estado === filterEstado;
  });

  const openNew = () => {
    clearPendingPhotos();
    setForm({ ...EMPTY_FORM, fechaIngreso: new Date().toISOString().split("T")[0] });
    setEditingId(null);
    setShowMoreFields(false);
    setShowModal(true);
  };

  const openEdit = (o: OrdenTrabajo) => {
    clearPendingPhotos();
    setForm({
      modalidad: o.modalidad || "taller",
      clienteNombre: o.clienteNombre,
      clienteTelefono: o.clienteTelefono,
      clienteDireccion: o.clienteDireccion || "",
      equipo: o.equipo,
      marca: o.marca,
      modelo: o.modelo,
      accesorios: o.accesorios || "",
      problemaReportado: o.problemaReportado,
      diagnostico: o.diagnostico,
      estado: o.estado,
      fechaIngreso: o.fechaIngreso.split("T")[0],
      fechaEstimada: o.fechaEstimada ? o.fechaEstimada.split("T")[0] : "",
      garantiaHasta: o.garantiaHasta ? o.garantiaHasta.split("T")[0] : "",
      presupuesto: o.presupuesto,
    });
    setEditingId(o.id);
    setShowMoreFields(true);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      if (editingId) {
        await updateOrden(editingId, form);
      } else {
        const filesToUpload = pendingPhotos.map((p) => p.file);
        const created = await addOrden(form);
        if (created && filesToUpload.length > 0) {
          await uploadOrderPhotos(created.id, filesToUpload);
        }
      }
      clearPendingPhotos();
      setShowModal(false);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  const openQuoteModal = (orden: OrdenTrabajo) => {
    setQuoteModalOrder(orden);
    setQuoteDiagnostico(orden.diagnostico || "");
    setQuoteMonto(orden.presupuesto > 0 ? String(orden.presupuesto) : "");
  };

  const openDeliverModal = (orden: OrdenTrabajo) => {
    setDeliverModalOrder(orden);
    setDeliverMonto(orden.presupuesto > 0 ? String(orden.presupuesto) : "");
    setDeliverMetodo("efectivo");
    setDeliverWarrantyDays(30);
  };

  const handleAdvanceEstado = (orden: OrdenTrabajo) => {
    if (orden.estado === "en_diagnostico") {
      openQuoteModal(orden);
      return;
    }
    const idx = ESTADO_FLOW.indexOf(orden.estado);
    if (idx >= 0 && idx < ESTADO_FLOW.length - 1) {
      setNoteModalData({ orden, newState: ESTADO_FLOW[idx + 1] });
    }
  };

  const handleRegresarEstado = async (orden: OrdenTrabajo) => {
    const idx = ESTADO_FLOW.indexOf(orden.estado);
    if (idx > 0) {
      await changeEstado(orden.id, ESTADO_FLOW[idx - 1], "Regreso por corrección");
    }
  };

  const handleSubmitQuote = async (sendWhatsApp: boolean) => {
    if (!quoteModalOrder || quoteSubmitting) return;
    setQuoteSubmitting(true);
    try {
      const monto = Math.max(0, Math.round(Number(quoteMonto) || 0));
      const diag = quoteDiagnostico.trim();
      const nota = monto > 0 ? `Presupuesto: ${formatCurrency(monto)}` : "Presupuestado";
      const updated = await transitionOrden(
        quoteModalOrder.id,
        { diagnostico: diag, presupuesto: monto },
        "presupuestado",
        nota
      );
      setQuoteModalOrder(null);
      if (updated && sendWhatsApp) {
        handleSendWhatsApp(updated);
      }
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const handleSubmitDelivery = async (sendWhatsApp: boolean) => {
    if (!deliverModalOrder || deliverSubmitting) return;
    setDeliverSubmitting(true);
    try {
      const monto = Math.max(0, Math.round(Number(deliverMonto) || 0));
      const garantiaHasta = addDaysIsoDate(deliverWarrantyDays);
      if (monto > 0) {
        await addVenta({
          items: [
            {
              productoId: deliverModalOrder.id,
              nombre: `Reparacion: ${deliverModalOrder.equipo} ${deliverModalOrder.marca} ${deliverModalOrder.modelo}`,
              cantidad: 1,
              precioUnitario: monto,
            },
          ],
          total: monto,
          canal: "local",
          metodoPago: deliverMetodo,
          clienteNombre: deliverModalOrder.clienteNombre,
        });
      }

      const garantiaTexto = garantiaHasta ? ` Garantía hasta ${formatDate(garantiaHasta)}.` : "";
      const nota =
        monto > 0
          ? `Entregado y cobrado (${formatCurrency(monto)} · ${deliverMetodo}).${garantiaTexto}`
          : `Entregado.${garantiaTexto}`;

      const updated = await transitionOrden(
        deliverModalOrder.id,
        { presupuesto: monto, garantiaHasta },
        "entregado",
        nota
      );
      setDeliverModalOrder(null);
      if (updated && sendWhatsApp) {
        handleSendWhatsApp(updated);
      }
    } finally {
      setDeliverSubmitting(false);
    }
  };

  const handleSendWhatsApp = (orden: OrdenTrabajo) => {
    const trackingUrl = getTrackingUrl(orden);
    const msg = buildOrderWhatsAppMessage(orden, trackingUrl);
    const url = buildWhatsAppUrl(orden.clienteTelefonoNorm || orden.clienteTelefono, msg);
    if (!url) {
      toast.error("Teléfono inválido para WhatsApp");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
    void logManualNotification(orden.id, orden.estado);
  };

  const handleCopyTrackingLink = async (orden: OrdenTrabajo) => {
    const trackingUrl = getTrackingUrl(orden);
    try {
      await navigator.clipboard.writeText(trackingUrl);
      toast.success("Link de seguimiento copiado");
    } catch {
      toast.error("No se pudo copiar el link");
    }
  };

  const normalizedTelPreview = normalizeArgentinaPhone(form.clienteTelefono);
  const ic = "admin-input";
  const lc = "block text-sm font-semibold text-rm-text-muted mb-1.5";

  const filterPills = [
    { key: "all", label: "Todas", count: countsByGroup.all },
    { key: "activas", label: "Activas", count: countsByGroup.activas },
    { key: "por_revisar", label: "Por revisar", count: countsByGroup.por_revisar },
    { key: "en_curso", label: "En curso", count: countsByGroup.en_curso },
    { key: "listo", label: "Listas", count: countsByGroup.listo },
    { key: "cerradas", label: "Cerradas", count: countsByGroup.cerradas },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Órdenes</h1>
          <p className="text-rm-text-muted mt-0.5 text-sm">
            {countsByGroup.activas} activas · {countsByGroup.all} totales
          </p>
        </div>
        <button
          onClick={openNew}
          className="hidden lg:flex btn-pill-blue items-center gap-2 px-5 py-3 text-sm justify-center active:scale-95 transition-transform"
        >
          <Plus className="w-4 h-4" /> Nueva Orden
        </button>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <label htmlFor="ordenes-search" className="sr-only">
            Buscar órdenes por cliente, teléfono, equipo o número
          </label>
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-rm-text-muted pointer-events-none" />
          <input
            id="ordenes-search"
            type="text"
            placeholder="Buscar cliente, teléfono, equipo o #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${ic} pl-11 ${search ? "pr-11" : ""}`}
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-rm-text-muted hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1" role="group" aria-label="Filtrar por estado">
          {filterPills.map((pill) => {
            const active = filterEstado === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterEstado(pill.key)}
                className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold border transition-all active:scale-95 ${
                  active
                    ? "bg-rm-blue text-white border-rm-blue shadow-sm shadow-rm-blue/25"
                    : "bg-white/[0.03] text-rm-text-muted border-white/10 hover:text-white"
                }`}
              >
                {pill.label} ({pill.count})
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-rm-text-muted">
          <ClipboardList className="w-14 h-14 mb-4 opacity-30" />
          <p className="text-lg font-medium text-white">No hay órdenes</p>
          <p className="text-sm text-rm-text-muted mb-5">Tocá + para cargar un equipo en segundos</p>
          <button
            onClick={openNew}
            className="btn-pill-blue flex items-center gap-2 px-6 py-3 text-sm active:scale-95"
          >
            <Plus className="w-4 h-4" /> Nueva Orden
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          {filtered.map((o) => (
            <div
              key={o.id}
              className="liquid-glass glass-shine rounded-2xl p-4 sm:p-5 transition-all"
            >
              <div
                role="button"
                tabIndex={0}
                aria-label={`Ver detalle de orden ${o.numeroOrden ? `#${o.numeroOrden} ` : ""}de ${o.clienteNombre}`}
                onClick={() => setDetailId(o.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setDetailId(o.id);
                  }
                }}
                className="cursor-pointer rounded-xl"
              >
                <div className="flex items-start justify-between mb-2.5 gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      {o.numeroOrden ? (
                        <span className="text-xs font-mono font-bold text-blue-800 bg-blue-100 border border-blue-300 dark:text-rm-blue dark:bg-rm-blue/10 dark:border-rm-blue/20 px-2 py-0.5 rounded-md">
                          #{o.numeroOrden}
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-rm-text-muted">
                        {o.modalidad === "domicilio" ? (
                          <MapPin className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                        ) : (
                          <Wrench className="w-3 h-3 text-rm-blue" />
                        )}
                        {o.modalidad === "domicilio" ? "Domicilio" : "Taller"}
                      </span>
                      {o.fotosUrls.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 border border-blue-300 dark:bg-rm-blue/10 dark:border-rm-blue/20 dark:text-rm-blue">
                          <Camera className="w-3 h-3" /> {o.fotosUrls.length}
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-white text-base sm:text-lg truncate">{o.clienteNombre}</p>
                    <p className="text-xs sm:text-sm text-rm-text-muted truncate">{o.clienteTelefono}</p>
                  </div>
                  <StatusBadge
                    label={ESTADO_ORDEN_LABELS[o.estado] || o.estado}
                    colorClasses={ESTADO_ORDEN_COLORS[o.estado] || "bg-white/5 text-rm-text-muted border-white/10"}
                  />
                </div>

                <div className="space-y-1 mb-3 text-sm">
                  <p className="truncate">
                    <span className="text-rm-text-muted">Equipo:</span>{" "}
                    <span className="text-white font-medium">
                      {o.equipo} {o.marca} {o.modelo}
                    </span>
                  </p>
                  <p className="line-clamp-1 text-xs sm:text-sm">
                    <span className="text-rm-text-muted">Falla: {o.problemaReportado}</span>
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <p className="text-xs text-rm-text-muted flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatDate(o.fechaIngreso)}
                    </p>
                    {o.presupuesto > 0 && (
                      <p className="text-sm text-white font-mono font-bold">
                        {formatCurrency(o.presupuesto)}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => handleSendWhatsApp(o)}
                  aria-label={`Enviar WhatsApp a ${o.clienteNombre}`}
                  className="flex items-center justify-center gap-1.5 min-h-[42px] px-2.5 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 hover:bg-emerald-200/80 dark:text-emerald-300 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:hover:bg-emerald-500/20 active:scale-95 transition-all"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>WhatsApp</span>
                </button>

                {o.estado === "listo" ? (
                  <button
                    type="button"
                    onClick={() => openDeliverModal(o)}
                    aria-label={`Entregar y cobrar orden de ${o.clienteNombre}`}
                    className="flex items-center justify-center gap-1.5 min-h-[42px] px-2.5 rounded-xl text-xs font-bold text-blue-800 bg-blue-100 border border-blue-300 hover:bg-blue-200/80 dark:text-rm-blue dark:bg-rm-blue/15 dark:border-rm-blue/25 active:scale-95 transition-all"
                  >
                    <ArrowRightCircle className="w-4 h-4 shrink-0" />
                    <span>Entregar</span>
                  </button>
                ) : o.estado !== "entregado" && o.estado !== "rechazado" && ESTADO_FLOW.includes(o.estado) ? (
                  <button
                    type="button"
                    onClick={() => handleAdvanceEstado(o)}
                    aria-label={`Avanzar estado de orden de ${o.clienteNombre}`}
                    className="flex items-center justify-center gap-1.5 min-h-[42px] px-2.5 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 hover:bg-emerald-200/80 dark:text-emerald-300 dark:bg-emerald-400/10 dark:border-emerald-400/20 active:scale-95 transition-all"
                  >
                    <ArrowRightCircle className="w-4 h-4 shrink-0" />
                    <span>Avanzar</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleCopyTrackingLink(o)}
                    aria-label={`Copiar link de seguimiento de ${o.clienteNombre}`}
                    className="btn-glass flex items-center justify-center gap-1.5 min-h-[42px] px-2.5 text-xs active:scale-95"
                  >
                    <Copy className="w-4 h-4 shrink-0" />
                    <span>Link</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setDetailId(o.id)}
                  aria-label={`Abrir detalle de orden de ${o.clienteNombre}`}
                  className="btn-glass flex items-center justify-center min-h-[42px] px-2.5 text-xs active:scale-95"
                >
                  Detalle
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mobile Floating Action Button */}
      <button
        type="button"
        onClick={openNew}
        aria-label="Nueva orden"
        className="lg:hidden fixed bottom-20 right-4 z-20 w-14 h-14 rounded-full bg-rm-blue hover:bg-rm-blue-dark text-white shadow-xl shadow-rm-blue/35 flex items-center justify-center active:scale-95 transition-transform"
      >
        <Plus className="w-7 h-7" />
      </button>

      {/* Detail Modal */}
      <Modal
        isOpen={!!showDetail}
        onClose={() => setDetailId(null)}
        title={`Orden ${showDetail?.numeroOrden ? `#${showDetail.numeroOrden}` : ""} - ${showDetail?.clienteNombre ?? ""}`}
      >
        {showDetail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={ESTADO_ORDEN_LABELS[showDetail.estado] || showDetail.estado}
                  colorClasses={ESTADO_ORDEN_COLORS[showDetail.estado] || "bg-white/5 text-rm-text-muted border-white/10"}
                />
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-rm-text-muted">
                  {showDetail.modalidad === "domicilio" ? "Visita a domicilio" : "En taller"}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="detail-estado" className={lc}>Cambiar estado rápido</label>
              <select
                id="detail-estado"
                value={showDetail.estado}
                onChange={(e) => {
                  const nextState = e.target.value as EstadoOrden;
                  if (nextState !== showDetail.estado) {
                    void changeEstado(showDetail.id, nextState, "Cambio manual de estado");
                  }
                }}
                className={ic}
              >
                {Object.entries(ESTADO_ORDEN_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div>
                <p className="text-xs text-rm-text-muted uppercase tracking-wider mb-1">Cliente</p>
                <p className="text-white font-semibold text-sm">{showDetail.clienteNombre}</p>
              </div>
              <div>
                <p className="text-xs text-rm-text-muted uppercase tracking-wider mb-1">Teléfono</p>
                <a href={`tel:${showDetail.clienteTelefono}`} className="text-rm-blue font-semibold text-sm block">
                  {showDetail.clienteTelefono}
                </a>
                {showDetail.clienteTelefonoNorm ? (
                  <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400">+{showDetail.clienteTelefonoNorm}</p>
                ) : null}
              </div>
              <div>
                <p className="text-xs text-rm-text-muted uppercase tracking-wider mb-1">Equipo</p>
                <p className="text-white text-sm">
                  {showDetail.equipo} {showDetail.marca} {showDetail.modelo}
                </p>
              </div>
              <div>
                <p className="text-xs text-rm-text-muted uppercase tracking-wider mb-1">Presupuesto</p>
                <p className="text-white font-mono text-sm">{formatCurrency(showDetail.presupuesto)}</p>
              </div>
              {showDetail.clienteDireccion ? (
                <div className="col-span-2">
                  <p className="text-xs text-rm-text-muted uppercase tracking-wider mb-1">Dirección</p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(showDetail.clienteDireccion)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-rm-blue hover:underline"
                  >
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span>{showDetail.clienteDireccion}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  </a>
                </div>
              ) : null}
              {showDetail.accesorios ? (
                <div className="col-span-2">
                  <p className="text-xs text-rm-text-muted uppercase tracking-wider mb-1">Accesorios recibidos</p>
                  <p className="text-white text-sm">{showDetail.accesorios}</p>
                </div>
              ) : null}
              {showDetail.garantiaHasta ? (
                <div className="col-span-2">
                  <p className="text-xs text-rm-text-muted uppercase tracking-wider mb-1">Garantía hasta</p>
                  <p className="text-emerald-700 dark:text-emerald-400 font-semibold text-sm flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> {formatDate(showDetail.garantiaHasta)}
                  </p>
                </div>
              ) : null}
            </div>

            <div>
              <p className="text-xs text-rm-text-muted uppercase tracking-wider mb-1">Problema</p>
              <p className="text-white text-sm">{showDetail.problemaReportado || "-"}</p>
            </div>
            <div>
              <p className="text-xs text-rm-text-muted uppercase tracking-wider mb-1">Diagnóstico</p>
              <p className="text-white text-sm">{showDetail.diagnostico || "-"}</p>
            </div>

            <OrderPhotosGallery
              ordenId={showDetail.id}
              photoPaths={showDetail.fotosUrls}
              getSignedPhotoUrls={getSignedPhotoUrls}
              onUploadFiles={uploadOrderPhotos}
              onRemovePhoto={removeOrderPhoto}
            />

            {(showDetail.estado === "recibido" || showDetail.estado === "en_diagnostico") && (
              <button
                type="button"
                onClick={() => openQuoteModal(showDetail)}
                className="w-full btn-pill-blue flex items-center justify-center gap-2 px-4 min-h-[46px] text-sm active:scale-95"
              >
                <Receipt className="w-4 h-4" /> Presupuestar ahora
              </button>
            )}

            {showDetail.estado === "listo" && (
              <button
                type="button"
                onClick={() => openDeliverModal(showDetail)}
                className="w-full btn-pill-blue flex items-center justify-center gap-2 px-4 min-h-[46px] text-sm active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4" /> Entregar y cobrar
              </button>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleSendWhatsApp(showDetail)}
                className="flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold text-white bg-green-600 hover:bg-green-700 transition-all active:scale-95"
              >
                <MessageCircle className="w-4 h-4" /> Enviar WhatsApp
              </button>
              <button
                type="button"
                onClick={() => handleCopyTrackingLink(showDetail)}
                className="btn-glass flex items-center justify-center gap-2 px-4 min-h-[44px] text-xs active:scale-95"
              >
                <Copy className="w-4 h-4" /> Copiar link
              </button>
              <button
                type="button"
                onClick={() => {
                  setDetailId(null);
                  openEdit(showDetail);
                }}
                className="btn-glass flex items-center justify-center gap-2 px-4 min-h-[44px] text-xs text-rm-blue active:scale-95"
              >
                <Pencil className="w-4 h-4" /> Editar orden
              </button>
              {ESTADO_FLOW.indexOf(showDetail.estado) > 0 ? (
                <button
                  type="button"
                  onClick={() => void handleRegresarEstado(showDetail)}
                  className="flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold text-amber-900 bg-amber-100 border border-amber-300 dark:text-amber-300 dark:bg-amber-500/15 dark:border-amber-500/30 active:scale-95 transition-all"
                >
                  <Undo2 className="w-4 h-4" /> Volver atrás
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(showDetail.id)}
                  className="flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold text-red-800 bg-red-100 border border-red-300 dark:text-red-400 dark:bg-red-500/10 dark:border-red-500/20 active:scale-95 transition-all"
                >
                  <Trash2 className="w-4 h-4" /> Eliminar
                </button>
              )}
            </div>

            {ESTADO_FLOW.indexOf(showDetail.estado) > 0 && (
              <button
                type="button"
                onClick={() => setDeleteConfirm(showDetail.id)}
                className="w-full flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl text-xs font-bold text-red-800 bg-red-100 border border-red-300 dark:text-red-400 dark:bg-red-500/10 dark:border-red-500/20 active:scale-95 transition-all"
              >
                <Trash2 className="w-4 h-4" /> Eliminar orden
              </button>
            )}

            <div>
              <p className="text-xs text-rm-text-muted uppercase tracking-wider mb-3">Historial</p>
              {showDetail.historial.map((h, i) => (
                <div key={h.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        i === showDetail.historial.length - 1 ? "bg-rm-blue" : "bg-white/20"
                      }`}
                    />
                    {i < showDetail.historial.length - 1 && <div className="w-px flex-1 bg-white/10" />}
                  </div>
                  <div className="pb-3 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={ESTADO_ORDEN_LABELS[h.estadoNuevo] || h.estadoNuevo}
                        colorClasses={ESTADO_ORDEN_COLORS[h.estadoNuevo] || "bg-white/5 text-rm-text-muted border-white/10"}
                      />
                      <span className="text-xs text-rm-text-muted">{formatDateTime(h.fecha)}</span>
                    </div>
                    {h.nota && <p className="text-xs text-rm-text-muted mt-1">{h.nota}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Create/Edit Modal (Mobile-first 20s intake) */}
      <Modal isOpen={showModal} onClose={closeFormModal} title={editingId ? "Editar Orden" : "Nueva Orden"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Segmented Modalidad Toggle */}
          <div>
            <p className={lc}>Modalidad</p>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Modalidad de servicio">
              <button
                type="button"
                aria-pressed={form.modalidad === "taller"}
                onClick={() => setForm({ ...form, modalidad: "taller" })}
                className={`flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-sm font-bold border transition-all active:scale-95 ${
                  form.modalidad === "taller"
                    ? "bg-rm-blue text-white border-rm-blue shadow-sm shadow-rm-blue/25"
                    : "bg-white/[0.03] text-rm-text-muted border-white/10"
                }`}
              >
                <Wrench className="w-4 h-4" /> En taller
              </button>
              <button
                type="button"
                aria-pressed={form.modalidad === "domicilio"}
                onClick={() => setForm({ ...form, modalidad: "domicilio" })}
                className={`flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-sm font-bold border transition-all active:scale-95 ${
                  form.modalidad === "domicilio"
                    ? "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40"
                    : "bg-white/[0.03] text-rm-text-muted border-white/10"
                }`}
              >
                <MapPin className="w-4 h-4" /> A domicilio
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="orden-cliente" className={lc}>Cliente *</label>
              <input
                id="orden-cliente"
                type="text"
                autoComplete="name"
                required
                value={form.clienteNombre}
                onChange={(e) => setForm({ ...form, clienteNombre: e.target.value })}
                className={ic}
                placeholder="Juan Pérez"
              />
            </div>
            <div>
              <label htmlFor="orden-telefono" className={lc}>Teléfono *</label>
              <input
                id="orden-telefono"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                aria-invalid={Boolean(form.clienteTelefono.trim() && normalizedTelPreview.length < 12)}
                aria-describedby="orden-telefono-hint"
                value={form.clienteTelefono}
                onChange={(e) => setForm({ ...form, clienteTelefono: e.target.value })}
                className={ic}
                placeholder="11 1234-5678"
              />
              <div id="orden-telefono-hint" aria-live="polite">
                {form.clienteTelefono.trim() ? (
                  normalizedTelPreview.length >= 12 ? (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 font-mono mt-1">
                      WhatsApp: +{normalizedTelPreview}
                    </p>
                  ) : (
                    <p className="text-xs text-amber-800 dark:text-amber-400 mt-1">
                      Revisá el código de área/número para WhatsApp
                    </p>
                  )
                ) : null}
              </div>
            </div>
          </div>

          {customerSuggestions.length > 0 && (
            <div className="rounded-2xl border border-rm-blue/25 bg-rm-blue/5 p-2.5 space-y-1.5">
              <p className="text-xs font-semibold text-rm-blue px-1">Clientes frecuentes</p>
              <div className="space-y-1">
                {customerSuggestions.map((c) => (
                  <button
                    key={`${c.nombre}-${c.telefono}`}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        clienteNombre: c.nombre,
                        clienteTelefono: c.telefono,
                        clienteDireccion: c.direccion || prev.clienteDireccion,
                      }))
                    }
                    className="w-full text-left px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-xs transition-colors flex flex-wrap items-center justify-between gap-2 active:scale-[0.99]"
                  >
                    <span className="font-semibold text-white">{c.nombre}</span>
                    <span className="text-rm-text-muted">
                      {c.telefono}
                      {c.direccion ? ` · ${c.direccion}` : ""}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {form.modalidad === "domicilio" && (
            <div>
              <label htmlFor="orden-direccion" className={lc}>Dirección *</label>
              <input
                id="orden-direccion"
                type="text"
                autoComplete="street-address"
                required
                value={form.clienteDireccion}
                onChange={(e) => setForm({ ...form, clienteDireccion: e.target.value })}
                className={`${ic} border-amber-500/40`}
                placeholder="Ej: Av. Luro 3100, Laferrere"
              />
            </div>
          )}

          {/* Quick-select equipment chips + input */}
          <div>
            <label htmlFor="orden-equipo" className={lc}>Equipo *</label>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2" role="group" aria-label="Equipos frecuentes">
              {QUICK_EQUIPMENT_CHIPS.map((chip) => {
                const selected = form.equipo.trim().toLowerCase() === chip.toLowerCase();
                return (
                  <button
                    key={chip}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setForm({ ...form, equipo: chip })}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all active:scale-95 ${
                      selected
                        ? "bg-blue-100 text-blue-900 border-blue-300 dark:bg-rm-blue/20 dark:text-rm-blue dark:border-rm-blue/40"
                        : "bg-white/[0.03] text-rm-text-muted border-white/10 hover:text-white"
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
            <input
              id="orden-equipo"
              type="text"
              required
              value={form.equipo}
              onChange={(e) => setForm({ ...form, equipo: e.target.value })}
              className={ic}
              placeholder="Ej: Heladera, Lavarropas..."
            />
          </div>

          <div>
            <label htmlFor="orden-problema" className={lc}>Problema *</label>
            <textarea
              id="orden-problema"
              rows={2}
              required
              value={form.problemaReportado}
              onChange={(e) => setForm({ ...form, problemaReportado: e.target.value })}
              className={`${ic} resize-none`}
              placeholder="Describir problema..."
            />
          </div>

          {/* Fotos de ingreso */}
          {editingOrder ? (
            <div className="pt-2 border-t border-white/5">
              <OrderPhotosGallery
                ordenId={editingOrder.id}
                photoPaths={editingOrder.fotosUrls}
                getSignedPhotoUrls={getSignedPhotoUrls}
                onUploadFiles={uploadOrderPhotos}
                onRemovePhoto={removeOrderPhoto}
                compact
              />
            </div>
          ) : (
            <div className="pt-2 border-t border-white/5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={`${lc} mb-0`}>
                  Fotos de ingreso ({pendingPhotos.length}/{MAX_ORDER_PHOTOS})
                </p>
                {pendingPhotos.length < MAX_ORDER_PHOTOS && (
                  <div className="flex items-center gap-2">
                    <input
                      ref={createCameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleStagePendingPhotos(e.target.files)}
                      className="hidden"
                    />
                    <input
                      ref={createGalleryInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => handleStagePendingPhotos(e.target.files)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => createCameraInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-bold text-white bg-rm-blue hover:bg-rm-blue-dark disabled:opacity-60 transition-all active:scale-95"
                    >
                      <Camera className="w-3.5 h-3.5" /> Sacar foto
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => createGalleryInputRef.current?.click()}
                      className="btn-glass flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs disabled:opacity-60 active:scale-95"
                    >
                      <ImagePlus className="w-3.5 h-3.5" /> Galería
                    </button>
                  </div>
                )}
              </div>

              {pendingPhotos.length > 0 && (
                <div className="grid grid-cols-3 gap-2.5">
                  {pendingPhotos.map((item, idx) => (
                    <div
                      key={item.id}
                      className="relative aspect-square rounded-xl overflow-hidden bg-white/5 border border-white/10"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.previewUrl}
                        alt={`Vista previa ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleRemovePendingPhoto(item.id)}
                        aria-label={`Quitar foto ${idx + 1}`}
                        className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-black/70 hover:bg-red-600 text-white transition-colors"
                        title="Quitar foto"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Collapsible secondary fields */}
          <div className="pt-2 border-t border-white/5">
            <button
              type="button"
              aria-expanded={showMoreFields}
              onClick={() => setShowMoreFields((prev) => !prev)}
              className="w-full flex items-center justify-between py-2.5 px-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs font-semibold text-rm-text-muted hover:text-white transition-colors"
            >
              <span>Más datos (marca, presupuesto, garantía...)</span>
              {showMoreFields ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showMoreFields && (
              <div className="space-y-4 pt-4">
                {editingId && (
                  <div>
                    <label htmlFor="orden-estado" className={lc}>Estado</label>
                    <select
                      id="orden-estado"
                      value={form.estado}
                      onChange={(e) => setForm({ ...form, estado: e.target.value as EstadoOrden })}
                      className={ic}
                    >
                      {Object.entries(ESTADO_ORDEN_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {form.modalidad === "taller" && (
                  <div>
                    <label htmlFor="orden-direccion-taller" className={lc}>Dirección (opcional)</label>
                    <input
                      id="orden-direccion-taller"
                      type="text"
                      autoComplete="street-address"
                      value={form.clienteDireccion}
                      onChange={(e) => setForm({ ...form, clienteDireccion: e.target.value })}
                      className={ic}
                      placeholder="Ej: Av. Luro 3100, Laferrere"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="orden-marca" className={lc}>Marca</label>
                    <input
                      id="orden-marca"
                      type="text"
                      value={form.marca}
                      onChange={(e) => setForm({ ...form, marca: e.target.value })}
                      className={ic}
                      placeholder="Patrick, Drean..."
                    />
                  </div>
                  <div>
                    <label htmlFor="orden-modelo" className={lc}>Modelo</label>
                    <input
                      id="orden-modelo"
                      type="text"
                      value={form.modelo}
                      onChange={(e) => setForm({ ...form, modelo: e.target.value })}
                      className={ic}
                      placeholder="HPK350"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="orden-accesorios" className={lc}>Accesorios recibidos</label>
                  <input
                    id="orden-accesorios"
                    type="text"
                    value={form.accesorios}
                    onChange={(e) => setForm({ ...form, accesorios: e.target.value })}
                    className={ic}
                    placeholder="Ej: Control remoto, cable, plaqueta suelta"
                  />
                </div>

                <div>
                  <label htmlFor="orden-diagnostico" className={lc}>Diagnóstico</label>
                  <textarea
                    id="orden-diagnostico"
                    rows={2}
                    value={form.diagnostico}
                    onChange={(e) => setForm({ ...form, diagnostico: e.target.value })}
                    className={`${ic} resize-none`}
                    placeholder="Opcional"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="orden-presupuesto" className={lc}>Presupuesto ($)</label>
                    <input
                      id="orden-presupuesto"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={form.presupuesto}
                      onChange={(e) => setForm({ ...form, presupuesto: Number(e.target.value) })}
                      className={ic}
                    />
                  </div>
                  <div>
                    <label htmlFor="orden-fecha-ingreso" className={lc}>Fecha ingreso</label>
                    <input
                      id="orden-fecha-ingreso"
                      type="date"
                      value={form.fechaIngreso}
                      onChange={(e) => setForm({ ...form, fechaIngreso: e.target.value })}
                      className={ic}
                    />
                  </div>
                  <div>
                    <label htmlFor="orden-fecha-estimada" className={lc}>Fecha estimada</label>
                    <input
                      id="orden-fecha-estimada"
                      type="date"
                      value={form.fechaEstimada}
                      onChange={(e) => setForm({ ...form, fechaEstimada: e.target.value })}
                      className={ic}
                    />
                  </div>
                  <div>
                    <label htmlFor="orden-garantia" className={lc}>Garantía hasta</label>
                    <input
                      id="orden-garantia"
                      type="date"
                      value={form.garantiaHasta}
                      onChange={(e) => setForm({ ...form, garantiaHasta: e.target.value })}
                      className={ic}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={closeFormModal}
              className="flex-1 btn-glass px-5 min-h-[48px] text-sm disabled:opacity-60 active:scale-95"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 btn-pill-blue flex items-center justify-center gap-2 px-5 min-h-[48px] text-sm disabled:opacity-70 active:scale-95"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {pendingPhotos.length > 0 && !editingId ? "Subiendo fotos..." : "Guardando..."}
                </>
              ) : editingId ? (
                "Guardar"
              ) : (
                "Crear Orden"
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete */}
      <Modal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        title="Confirmar Eliminación"
        maxWidth="max-w-md"
      >
        <p className="text-rm-text-muted mb-6 text-sm">¿Eliminar esta orden? Se perderá todo el historial.</p>
        <div className="flex gap-3">
          <button
            onClick={() => setDeleteConfirm(null)}
            className="flex-1 btn-glass px-5 min-h-[46px] text-sm active:scale-95"
          >
            Cancelar
          </button>
          <button
            onClick={() => {
              if (deleteConfirm) {
                if (detailId === deleteConfirm) setDetailId(null);
                deleteOrden(deleteConfirm);
                setDeleteConfirm(null);
              }
            }}
            className="flex-1 px-5 min-h-[46px] rounded-xl bg-red-600/80 backdrop-blur-sm border border-red-500/20 text-white font-bold hover:bg-red-500/80 transition-all text-sm active:scale-95"
          >
            Eliminar
          </button>
        </div>
      </Modal>

      {/* Note Modal */}
      <Modal
        isOpen={!!noteModalData}
        onClose={() => setNoteModalData(null)}
        title="Avanzar Estado"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-rm-text-muted">
            Avanzando a{" "}
            <strong className="text-white">
              {noteModalData && (ESTADO_ORDEN_LABELS[noteModalData.newState] || noteModalData.newState)}
            </strong>
          </p>
          <div>
            <label htmlFor="nota-estado" className={lc}>Nota al historial (Opcional)</label>
            <textarea
              id="nota-estado"
              rows={3}
              value={estadoNota}
              onChange={(e) => setEstadoNota(e.target.value)}
              className={`${ic} resize-none`}
              placeholder="El equipo fue revisado y..."
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              onClick={() => {
                if (noteModalData) {
                  changeEstado(noteModalData.orden.id, noteModalData.newState, "");
                  setNoteModalData(null);
                  setEstadoNota("");
                }
              }}
              className="flex-1 btn-glass px-5 min-h-[46px] text-sm active:scale-95"
            >
              Omitir
            </button>
            <button
              onClick={() => {
                if (noteModalData) {
                  changeEstado(noteModalData.orden.id, noteModalData.newState, estadoNota);
                  setNoteModalData(null);
                  setEstadoNota("");
                }
              }}
              className="flex-1 btn-pill-blue px-5 min-h-[46px] text-sm active:scale-95"
            >
              Guardar y Avanzar
            </button>
          </div>
        </div>
      </Modal>

      {/* Quick Quote ("Presupuestar") Modal */}
      <Modal
        isOpen={!!quoteModalOrder}
        onClose={() => !quoteSubmitting && setQuoteModalOrder(null)}
        title={`Presupuestar ${quoteModalOrder?.numeroOrden ? `#${quoteModalOrder.numeroOrden}` : ""}`}
        maxWidth="max-w-md"
      >
        {quoteModalOrder && (
          <div className="space-y-4">
            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 text-xs">
              <p className="font-bold text-white text-sm">{quoteModalOrder.clienteNombre}</p>
              <p className="text-rm-text-muted mt-0.5">
                {quoteModalOrder.equipo} {quoteModalOrder.marca} {quoteModalOrder.modelo}
              </p>
            </div>

            <div>
              <label htmlFor="quote-diagnostico" className={lc}>Diagnóstico técnico</label>
              <textarea
                id="quote-diagnostico"
                rows={3}
                value={quoteDiagnostico}
                onChange={(e) => setQuoteDiagnostico(e.target.value)}
                className={`${ic} resize-none`}
                placeholder="Ej: Cambio de capacitor y recarga de gas..."
              />
            </div>

            <div>
              <label htmlFor="quote-monto" className={lc}>Presupuesto ($ ARS)</label>
              <input
                id="quote-monto"
                type="number"
                inputMode="numeric"
                min="0"
                value={quoteMonto}
                onChange={(e) => setQuoteMonto(e.target.value)}
                className={ic}
                placeholder="Ej: 45000"
              />
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={quoteSubmitting}
                onClick={() => void handleSubmitQuote(true)}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-full text-sm font-bold text-white bg-green-600 hover:bg-green-700 disabled:opacity-70 active:scale-95 transition-all"
              >
                {quoteSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MessageCircle className="w-4 h-4" />
                )}
                Guardar y enviar WhatsApp
              </button>
              <button
                type="button"
                disabled={quoteSubmitting}
                onClick={() => void handleSubmitQuote(false)}
                className="w-full btn-glass min-h-[46px] text-sm disabled:opacity-70 active:scale-95"
              >
                Solo guardar presupuesto
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Quick Deliver & Collect ("Entregar y Cobrar") Modal */}
      <Modal
        isOpen={!!deliverModalOrder}
        onClose={() => !deliverSubmitting && setDeliverModalOrder(null)}
        title={`Entregar ${deliverModalOrder?.numeroOrden ? `#${deliverModalOrder.numeroOrden}` : ""}`}
        maxWidth="max-w-md"
      >
        {deliverModalOrder && (
          <div className="space-y-4">
            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3 text-xs">
              <p className="font-bold text-white text-sm">{deliverModalOrder.clienteNombre}</p>
              <p className="text-rm-text-muted mt-0.5">
                {deliverModalOrder.equipo} {deliverModalOrder.marca} {deliverModalOrder.modelo}
              </p>
            </div>

            <div>
              <label htmlFor="deliver-monto" className={lc}>Monto cobrado ($ ARS)</label>
              <input
                id="deliver-monto"
                type="number"
                inputMode="numeric"
                min="0"
                value={deliverMonto}
                onChange={(e) => setDeliverMonto(e.target.value)}
                className={ic}
                placeholder="0"
              />
            </div>

            <div>
              <p className={lc}>Medio de pago</p>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Medio de pago">
                {(
                  [
                    { key: "efectivo", label: "Efectivo" },
                    { key: "transferencia", label: "Transferencia" },
                    { key: "mercadopago", label: "Mercado Pago" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={deliverMetodo === item.key}
                    onClick={() => setDeliverMetodo(item.key)}
                    className={`min-h-[44px] px-2 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                      deliverMetodo === item.key
                        ? "bg-rm-blue text-white border-rm-blue"
                        : "bg-white/[0.03] text-rm-text-muted border-white/10"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className={lc}>Garantía</p>
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Plazo de garantía">
                {(
                  [
                    { days: 0, label: "Sin" },
                    { days: 30, label: "30 días" },
                    { days: 60, label: "60 días" },
                    { days: 90, label: "90 días" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    aria-pressed={deliverWarrantyDays === opt.days}
                    onClick={() => setDeliverWarrantyDays(opt.days)}
                    className={`min-h-[42px] px-2 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                      deliverWarrantyDays === opt.days
                        ? "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40"
                        : "bg-white/[0.03] text-rm-text-muted border-white/10"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={deliverSubmitting}
                onClick={() => void handleSubmitDelivery(true)}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-full text-sm font-bold text-white bg-green-600 hover:bg-green-700 disabled:opacity-70 active:scale-95 transition-all"
              >
                {deliverSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MessageCircle className="w-4 h-4" />
                )}
                Entregar y mandar comprobante
              </button>
              <button
                type="button"
                disabled={deliverSubmitting}
                onClick={() => void handleSubmitDelivery(false)}
                className="w-full btn-glass min-h-[46px] text-sm disabled:opacity-70 active:scale-95"
              >
                Confirmar entrega sin WhatsApp
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function OrdenesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-8 h-8 border-2 border-rm-blue border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <OrdenesContent />
    </Suspense>
  );
}
