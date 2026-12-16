"use client";

import { useEffect, useRef, useState } from "react";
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
import type { OrdenTrabajo, EstadoOrden, ModalidadServicio } from "@/lib/types";
import Modal from "../components/Modal";
import StatusBadge from "../components/StatusBadge";
import OrderPhotosGallery from "../components/OrderPhotosGallery";

type PendingPhoto = {
  id: string;
  file: File;
  previewUrl: string;
};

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

export default function OrdenesPage() {
  const {
    ordenes,
    loaded,
    addOrden,
    updateOrden,
    changeEstado,
    deleteOrden,
    uploadOrderPhotos,
    removeOrderPhoto,
    getSignedPhotoUrls,
    logManualNotification,
  } = useOrders();
  const { addVenta } = useSales();
  const [search, setSearch] = useState("");
  const [filterEstado, setFilterEstado] = useState<string>("all");
  const [showModal, setShowModal] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [estadoNota, setEstadoNota] = useState("");
  const [noteModalData, setNoteModalData] = useState<{ orden: OrdenTrabajo; newState: EstadoOrden } | null>(null);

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
    return matchesSearch && (filterEstado === "all" || o.estado === filterEstado);
  });

  const openNew = () => {
    clearPendingPhotos();
    setForm({ ...EMPTY_FORM, fechaIngreso: new Date().toISOString().split("T")[0] });
    setEditingId(null);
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

  const handleAdvanceEstado = (orden: OrdenTrabajo) => {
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

  const handleCobrar = async (orden: OrdenTrabajo) => {
    if (orden.presupuesto > 0) {
      await addVenta({
        items: [
          {
            productoId: orden.id,
            nombre: `Reparacion: ${orden.equipo} ${orden.marca} ${orden.modelo}`,
            cantidad: 1,
            precioUnitario: orden.presupuesto,
          },
        ],
        total: orden.presupuesto,
        canal: "local",
        metodoPago: "efectivo",
        clienteNombre: orden.clienteNombre,
      });
    }
    await changeEstado(orden.id, "entregado", "Entregado y cobrado.");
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
  const lc = "block text-sm font-semibold text-rm-text-muted mb-2";

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Órdenes de Trabajo</h1>
          <p className="text-rm-text-muted mt-1 text-sm">
            {ordenes.filter((o) => o.estado !== "entregado" && o.estado !== "rechazado").length} órdenes activas
          </p>
        </div>
        <button
          onClick={openNew}
          className="btn-pill-blue flex items-center gap-2 px-5 py-3 text-sm w-full sm:w-auto justify-center active:scale-95 transition-transform"
        >
          <Plus className="w-4 h-4" /> Nueva Orden
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-rm-text-muted/50" />
          <input
            type="text"
            placeholder="Buscar cliente, teléfono, equipo o #orden..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${ic} pl-11`}
          />
        </div>
        <select
          value={filterEstado}
          onChange={(e) => setFilterEstado(e.target.value)}
          className={`${ic} sm:w-auto sm:min-w-[170px]`}
        >
          <option value="all">Todos los estados</option>
          {Object.entries(ESTADO_ORDEN_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-rm-text-muted">
          <ClipboardList className="w-14 h-14 mb-4 opacity-15" />
          <p className="text-lg font-medium">No hay órdenes</p>
          <p className="text-sm opacity-50">Creá una orden para empezar</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          {filtered.map((o) => (
            <div
              key={o.id}
              className="liquid-glass glass-shine rounded-2xl p-4 sm:p-6 hover:-translate-y-0.5 transition-all group active:scale-[0.99]"
            >
              <div className="flex items-start justify-between mb-3 sm:mb-4 gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    {o.numeroOrden ? (
                      <span className="text-[11px] font-mono font-bold text-rm-blue bg-rm-blue/10 border border-rm-blue/20 px-2 py-0.5 rounded-md">
                        #{o.numeroOrden}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-rm-text-muted">
                      {o.modalidad === "domicilio" ? <MapPin className="w-3 h-3 text-amber-400" /> : <Wrench className="w-3 h-3 text-rm-blue" />}
                      {o.modalidad === "domicilio" ? "Domicilio" : "Taller"}
                    </span>
                    {o.fotosUrls.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rm-blue/10 border border-rm-blue/20 text-rm-blue">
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

              <div className="space-y-1 mb-3 sm:mb-4 text-sm">
                <p>
                  <span className="text-rm-text-muted/50">Equipo:</span>{" "}
                  <span className="text-white">
                    {o.equipo} {o.marca} {o.modelo}
                  </span>
                </p>
                <p className="line-clamp-1">
                  <span className="text-rm-text-muted/50">Problema:</span>{" "}
                  <span className="text-white">{o.problemaReportado}</span>
                </p>
                {o.presupuesto > 0 && (
                  <p>
                    <span className="text-rm-text-muted/50">Presupuesto:</span>{" "}
                    <span className="text-white font-mono">{formatCurrency(o.presupuesto)}</span>
                  </p>
                )}
                <p className="text-xs text-rm-text-muted/40 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatDate(o.fechaIngreso)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-white/5">
                <button onClick={() => setDetailId(o.id)} className="btn-glass px-3 py-2 text-xs active:scale-95">
                  Detalle
                </button>
                <button
                  onClick={() => handleSendWhatsApp(o)}
                  className="flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 active:scale-95 transition-all"
                  title="Enviar aviso por WhatsApp"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">WhatsApp</span>
                </button>
                <button
                  onClick={() => handleCopyTrackingLink(o)}
                  className="p-2 rounded-lg text-rm-text-muted hover:text-rm-blue hover:bg-white/5 active:scale-95 transition-all"
                  title="Copiar link de seguimiento"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  onClick={() => openEdit(o)}
                  className="p-2 rounded-lg text-rm-text-muted hover:text-rm-blue active:bg-rm-blue/10 transition-all"
                  title="Editar"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setDeleteConfirm(o.id)}
                  className="p-2 rounded-lg text-rm-text-muted hover:text-red-400 active:bg-red-400/10 transition-all"
                  title="Eliminar"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="ml-auto flex items-center gap-2">
                  {ESTADO_FLOW.indexOf(o.estado) > 0 && (
                    <button
                      onClick={() => handleRegresarEstado(o)}
                      className="flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold text-amber-500 bg-amber-500/10 border border-amber-500/15 active:scale-95 transition-all"
                      title="Volver atrás"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {o.estado === "listo" ? (
                    <button
                      onClick={() => handleCobrar(o)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-rm-blue bg-rm-blue/10 border border-rm-blue/20 active:scale-95 transition-all"
                    >
                      <ArrowRightCircle className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Cobrar y</span> Entregar
                    </button>
                  ) : (
                    o.estado !== "entregado" &&
                    o.estado !== "rechazado" &&
                    ESTADO_FLOW.includes(o.estado) && (
                      <button
                        onClick={() => handleAdvanceEstado(o)}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-emerald-400 bg-emerald-400/10 border border-emerald-400/15 active:scale-95 transition-all"
                      >
                        <ArrowRightCircle className="w-3.5 h-3.5" /> Avanzar
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail */}
      <Modal
        isOpen={!!showDetail}
        onClose={() => setDetailId(null)}
        title={`Orden ${showDetail?.numeroOrden ? `#${showDetail.numeroOrden}` : ""} - ${showDetail?.clienteNombre ?? ""}`}
      >
        {showDetail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                label={ESTADO_ORDEN_LABELS[showDetail.estado] || showDetail.estado}
                colorClasses={ESTADO_ORDEN_COLORS[showDetail.estado] || "bg-white/5 text-rm-text-muted border-white/10"}
              />
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-rm-text-muted">
                {showDetail.modalidad === "domicilio" ? "Visita a domicilio" : "En taller"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div>
                <p className="text-[10px] text-rm-text-muted uppercase tracking-wider mb-1">Cliente</p>
                <p className="text-white font-semibold text-sm">{showDetail.clienteNombre}</p>
              </div>
              <div>
                <p className="text-[10px] text-rm-text-muted uppercase tracking-wider mb-1">Teléfono</p>
                <p className="text-white text-sm">{showDetail.clienteTelefono}</p>
                {showDetail.clienteTelefonoNorm ? (
                  <p className="text-[11px] font-mono text-emerald-400">+{showDetail.clienteTelefonoNorm}</p>
                ) : null}
              </div>
              <div>
                <p className="text-[10px] text-rm-text-muted uppercase tracking-wider mb-1">Equipo</p>
                <p className="text-white text-sm">
                  {showDetail.equipo} {showDetail.marca} {showDetail.modelo}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-rm-text-muted uppercase tracking-wider mb-1">Presupuesto</p>
                <p className="text-white font-mono text-sm">{formatCurrency(showDetail.presupuesto)}</p>
              </div>
              {showDetail.clienteDireccion ? (
                <div className="col-span-2">
                  <p className="text-[10px] text-rm-text-muted uppercase tracking-wider mb-1">Dirección</p>
                  <p className="text-white text-sm">{showDetail.clienteDireccion}</p>
                </div>
              ) : null}
              {showDetail.accesorios ? (
                <div className="col-span-2">
                  <p className="text-[10px] text-rm-text-muted uppercase tracking-wider mb-1">Accesorios recibidos</p>
                  <p className="text-white text-sm">{showDetail.accesorios}</p>
                </div>
              ) : null}
              {showDetail.garantiaHasta ? (
                <div className="col-span-2">
                  <p className="text-[10px] text-rm-text-muted uppercase tracking-wider mb-1">Garantía hasta</p>
                  <p className="text-emerald-400 font-semibold text-sm flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> {formatDate(showDetail.garantiaHasta)}
                  </p>
                </div>
              ) : null}
            </div>

            <div>
              <p className="text-[10px] text-rm-text-muted uppercase tracking-wider mb-1">Problema</p>
              <p className="text-white text-sm">{showDetail.problemaReportado || "-"}</p>
            </div>
            <div>
              <p className="text-[10px] text-rm-text-muted uppercase tracking-wider mb-1">Diagnóstico</p>
              <p className="text-white text-sm">{showDetail.diagnostico || "-"}</p>
            </div>

            <OrderPhotosGallery
              ordenId={showDetail.id}
              photoPaths={showDetail.fotosUrls}
              getSignedPhotoUrls={getSignedPhotoUrls}
              onUploadFiles={uploadOrderPhotos}
              onRemovePhoto={removeOrderPhoto}
            />

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                onClick={() => handleSendWhatsApp(showDetail)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-green-600 hover:bg-green-700 transition-all active:scale-95"
              >
                <MessageCircle className="w-4 h-4" /> Enviar WhatsApp
              </button>
              <button
                onClick={() => handleCopyTrackingLink(showDetail)}
                className="btn-glass flex items-center gap-2 px-4 py-2.5 text-xs active:scale-95"
              >
                <Copy className="w-4 h-4" /> Copiar link cliente
              </button>
            </div>

            <div>
              <p className="text-[10px] text-rm-text-muted uppercase tracking-wider mb-3">Historial</p>
              {showDetail.historial.map((h, i) => (
                <div key={h.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        i === showDetail.historial.length - 1 ? "bg-rm-blue" : "bg-white/10"
                      }`}
                    />
                    {i < showDetail.historial.length - 1 && <div className="w-px flex-1 bg-white/5" />}
                  </div>
                  <div className="pb-3 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={ESTADO_ORDEN_LABELS[h.estadoNuevo] || h.estadoNuevo}
                        colorClasses={ESTADO_ORDEN_COLORS[h.estadoNuevo] || "bg-white/5 text-rm-text-muted border-white/10"}
                      />
                      <span className="text-[10px] text-rm-text-muted">{formatDateTime(h.fecha)}</span>
                    </div>
                    {h.nota && <p className="text-xs text-rm-text-muted mt-1">{h.nota}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Create/Edit */}
      <Modal isOpen={showModal} onClose={closeFormModal} title={editingId ? "Editar Orden" : "Nueva Orden"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={lc}>Modalidad</label>
              <select
                value={form.modalidad}
                onChange={(e) => setForm({ ...form, modalidad: e.target.value as ModalidadServicio })}
                className={ic}
              >
                <option value="taller">En taller</option>
                <option value="domicilio">Visita a domicilio</option>
              </select>
            </div>
            {editingId ? (
              <div>
                <label className={lc}>Estado</label>
                <select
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
            ) : (
              <div>
                <label className={lc}>Fecha ingreso</label>
                <input
                  type="date"
                  value={form.fechaIngreso}
                  onChange={(e) => setForm({ ...form, fechaIngreso: e.target.value })}
                  className={ic}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={lc}>Cliente *</label>
              <input
                type="text"
                required
                value={form.clienteNombre}
                onChange={(e) => setForm({ ...form, clienteNombre: e.target.value })}
                className={ic}
                placeholder="Juan Pérez"
              />
            </div>
            <div>
              <label className={lc}>Teléfono *</label>
              <input
                type="text"
                required
                value={form.clienteTelefono}
                onChange={(e) => setForm({ ...form, clienteTelefono: e.target.value })}
                className={ic}
                placeholder="11 1234-5678"
              />
              {form.clienteTelefono.trim() ? (
                normalizedTelPreview.length >= 12 ? (
                  <p className="text-[11px] text-emerald-400 font-mono mt-1">WhatsApp: +{normalizedTelPreview}</p>
                ) : (
                  <p className="text-[11px] text-amber-400 mt-1">Revisá el código de área/número para WhatsApp</p>
                )
              ) : null}
            </div>
          </div>

          <div>
            <label className={lc}>
              Dirección {form.modalidad === "domicilio" ? "*" : "(opcional)"}
            </label>
            <input
              type="text"
              required={form.modalidad === "domicilio"}
              value={form.clienteDireccion}
              onChange={(e) => setForm({ ...form, clienteDireccion: e.target.value })}
              className={`${ic} ${form.modalidad === "domicilio" ? "border-amber-500/40" : ""}`}
              placeholder="Ej: Av. Luro 3100, Laferrere"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={lc}>Equipo *</label>
              <input
                type="text"
                required
                value={form.equipo}
                onChange={(e) => setForm({ ...form, equipo: e.target.value })}
                className={ic}
                placeholder="Heladera"
              />
            </div>
            <div>
              <label className={lc}>Marca</label>
              <input
                type="text"
                value={form.marca}
                onChange={(e) => setForm({ ...form, marca: e.target.value })}
                className={ic}
                placeholder="Patrick"
              />
            </div>
            <div>
              <label className={lc}>Modelo</label>
              <input
                type="text"
                value={form.modelo}
                onChange={(e) => setForm({ ...form, modelo: e.target.value })}
                className={ic}
                placeholder="HPK350"
              />
            </div>
          </div>

          <div>
            <label className={lc}>Accesorios recibidos (opcional)</label>
            <input
              type="text"
              value={form.accesorios}
              onChange={(e) => setForm({ ...form, accesorios: e.target.value })}
              className={ic}
              placeholder="Ej: Control remoto, cable de alimentación, plaqueta suelta"
            />
          </div>

          <div>
            <label className={lc}>Problema *</label>
            <textarea
              rows={2}
              required
              value={form.problemaReportado}
              onChange={(e) => setForm({ ...form, problemaReportado: e.target.value })}
              className={`${ic} resize-none`}
              placeholder="Describir problema..."
            />
          </div>
          <div>
            <label className={lc}>Diagnóstico</label>
            <textarea
              rows={2}
              value={form.diagnostico}
              onChange={(e) => setForm({ ...form, diagnostico: e.target.value })}
              className={`${ic} resize-none`}
              placeholder="Opcional"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className={lc}>Presupuesto ($)</label>
              <input
                type="number"
                min="0"
                value={form.presupuesto}
                onChange={(e) => setForm({ ...form, presupuesto: Number(e.target.value) })}
                className={ic}
              />
            </div>
            <div>
              <label className={lc}>Fecha estimada</label>
              <input
                type="date"
                value={form.fechaEstimada}
                onChange={(e) => setForm({ ...form, fechaEstimada: e.target.value })}
                className={ic}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className={lc}>Garantía hasta</label>
              <input
                type="date"
                value={form.garantiaHasta}
                onChange={(e) => setForm({ ...form, garantiaHasta: e.target.value })}
                className={ic}
              />
            </div>
          </div>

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
                <label className={`${lc} mb-0`}>
                  Fotos de ingreso ({pendingPhotos.length}/{MAX_ORDER_PHOTOS})
                </label>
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
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-rm-blue hover:bg-rm-blue-dark disabled:opacity-60 transition-all active:scale-95"
                    >
                      <Camera className="w-3.5 h-3.5" /> Sacar foto
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => createGalleryInputRef.current?.click()}
                      className="btn-glass flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-60 active:scale-95"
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

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={closeFormModal}
              className="flex-1 btn-glass px-5 py-3 text-sm disabled:opacity-60 active:scale-95"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 btn-pill-blue flex items-center justify-center gap-2 px-5 py-3 text-sm disabled:opacity-70 active:scale-95"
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
            className="flex-1 btn-glass px-5 py-3 text-sm active:scale-95"
          >
            Cancelar
          </button>
          <button
            onClick={() => {
              if (deleteConfirm) {
                deleteOrden(deleteConfirm);
                setDeleteConfirm(null);
              }
            }}
            className="flex-1 px-5 py-3 rounded-xl bg-red-600/80 backdrop-blur-sm border border-red-500/20 text-white font-bold hover:bg-red-500/80 transition-all text-sm active:scale-95"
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
            <label className={lc}>Nota al historial (Opcional)</label>
            <textarea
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
              className="flex-1 btn-glass px-5 py-3 text-sm active:scale-95"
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
              className="flex-1 btn-pill-blue px-5 py-3 text-sm active:scale-95"
            >
              Guardar y Avanzar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
