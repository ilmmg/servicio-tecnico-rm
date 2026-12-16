"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import type { OrdenTrabajo, HistorialEntry, EstadoOrden, ModalidadServicio, DashboardStats } from "@/lib/types";
import { normalizeArgentinaPhone } from "@/lib/utils";
import {
  compressOrderImage,
  formatFileSize,
  MAX_ORDER_PHOTOS,
  ORDER_PHOTOS_BUCKET,
} from "@/lib/imageCompression";
import { toast } from "sonner";



function mapOrdenFromDB(row: Record<string, unknown>, historial: HistorialEntry[] = []): OrdenTrabajo {
  return {
    id: row.id as string,
    numeroOrden: (row.numero_orden as number) || undefined,
    publicToken: (row.public_token as string) || undefined,
    modalidad: ((row.modalidad as ModalidadServicio) || "taller"),
    clienteNombre: row.cliente_nombre as string,
    clienteTelefono: row.cliente_telefono as string,
    clienteTelefonoNorm: (row.cliente_telefono_norm as string) || normalizeArgentinaPhone((row.cliente_telefono as string) || ""),
    clienteDireccion: (row.cliente_direccion as string) || "",
    equipo: row.equipo as string,
    marca: (row.marca as string) || "",
    modelo: (row.modelo as string) || "",
    accesorios: (row.accesorios as string) || "",
    fotosUrls: Array.isArray(row.fotos_urls) ? (row.fotos_urls as string[]) : [],
    problemaReportado: row.problema_reportado as string,
    diagnostico: (row.diagnostico as string) || "",
    estado: row.estado as EstadoOrden,
    fechaIngreso: row.fecha_ingreso as string,
    fechaEstimada: (row.fecha_estimada as string) || "",
    garantiaHasta: (row.garantia_hasta as string) || "",
    presupuesto: (row.presupuesto as number) || 0,
    historial,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapHistorialFromDB(row: Record<string, unknown>): HistorialEntry {
  return {
    id: row.id as string,
    estadoAnterior: (row.estado_anterior as EstadoOrden) || null,
    estadoNuevo: row.estado_nuevo as EstadoOrden,
    nota: (row.nota as string) || "",
    fecha: row.fecha as string,
  };
}

function mapOrdenToDB(data: Partial<OrdenTrabajo>): Record<string, unknown> {
  const map: Record<string, unknown> = {};
  if (data.modalidad !== undefined) map.modalidad = data.modalidad;
  if (data.clienteNombre !== undefined) map.cliente_nombre = data.clienteNombre;
  if (data.clienteTelefono !== undefined) {
    map.cliente_telefono = data.clienteTelefono;
    map.cliente_telefono_norm = normalizeArgentinaPhone(data.clienteTelefono);
  }
  if (data.clienteDireccion !== undefined) map.cliente_direccion = data.clienteDireccion;
  if (data.equipo !== undefined) map.equipo = data.equipo;
  if (data.marca !== undefined) map.marca = data.marca;
  if (data.modelo !== undefined) map.modelo = data.modelo;
  if (data.accesorios !== undefined) map.accesorios = data.accesorios;
  if (data.fotosUrls !== undefined) map.fotos_urls = data.fotosUrls;
  if (data.problemaReportado !== undefined) map.problema_reportado = data.problemaReportado;
  if (data.diagnostico !== undefined) map.diagnostico = data.diagnostico;
  if (data.estado !== undefined) map.estado = data.estado;
  if (data.fechaIngreso !== undefined) map.fecha_ingreso = data.fechaIngreso;
  if (data.fechaEstimada !== undefined) map.fecha_estimada = data.fechaEstimada || null;
  if (data.garantiaHasta !== undefined) map.garantia_hasta = data.garantiaHasta || null;
  if (data.presupuesto !== undefined) map.presupuesto = data.presupuesto;
  return map;
}

export function useOrders() {
  const supabase = useMemo(() => createClient(), []);
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    async function load() {
      const { data: ordenesData, error: ordError } = await supabase
        .from("ordenes")
        .select("*")
        .order("created_at", { ascending: false });

      if (ordError) {
        console.error("Error cargando ordenes:", ordError);
        setOrdenes([]);
        setLoaded(true);
        return;
      }

      const { data: historialData } = await supabase
        .from("historial_ordenes")
        .select("*")
        .order("fecha", { ascending: true });

      const historialMap = new Map<string, HistorialEntry[]>();
      (historialData || []).forEach((h: Record<string, unknown>) => {
        const hEntry = mapHistorialFromDB(h);
        const list = historialMap.get(h.orden_id as string) || [];
        list.push(hEntry);
        historialMap.set(h.orden_id as string, list);
      });

      const mappedOrdenes = (ordenesData || []).map((o: Record<string, unknown>) =>
        mapOrdenFromDB(o, historialMap.get(o.id as string) || [])
      );

      setOrdenes(mappedOrdenes);
      setLoaded(true);
    }
    load();
  }, [supabase]);

  const addOrden = useCallback(
    async (data: Omit<OrdenTrabajo, "id" | "numeroOrden" | "publicToken" | "clienteTelefonoNorm" | "fotosUrls" | "historial" | "createdAt" | "updatedAt">) => {
      const dbData = mapOrdenToDB(data);
      const { data: inserted, error } = await supabase
        .from("ordenes")
        .insert(dbData)
        .select()
        .single();

      if (error) {
        console.error("Error creando orden:", error);
        toast.error("Error al crear la orden");
        return null;
      }

      const { data: hInserted } = await supabase
        .from("historial_ordenes")
        .insert({
          orden_id: inserted.id,
          estado_anterior: null,
          estado_nuevo: data.estado,
          nota: "Orden creada",
        })
        .select()
        .single();

      const historial = hInserted ? [mapHistorialFromDB(hInserted)] : [];
      const orden = mapOrdenFromDB(inserted, historial);
      toast.success("Orden creada exitosamente");
      setOrdenes((prev) => [orden, ...prev]);
      return orden;
    },
    [supabase]
  );

  const updateOrden = useCallback(
    async (id: string, data: Partial<OrdenTrabajo>) => {
      const dbData = mapOrdenToDB(data);
      const { error } = await supabase
        .from("ordenes")
        .update(dbData)
        .eq("id", id);

      if (error) {
        console.error("Error actualizando orden:", error);
        toast.error("Error al actualizar la orden");
        return;
      }

      toast.success("Orden actualizada");
      const normalizedTel = data.clienteTelefono !== undefined ? normalizeArgentinaPhone(data.clienteTelefono) : undefined;
      setOrdenes((prev) =>
        prev.map((o) =>
          o.id === id
            ? {
                ...o,
                ...data,
                ...(normalizedTel !== undefined ? { clienteTelefonoNorm: normalizedTel } : {}),
                updatedAt: new Date().toISOString(),
              }
            : o
        )
      );
    },
    [supabase]
  );

  const changeEstado = useCallback(
    async (id: string, nuevoEstado: EstadoOrden, nota: string = "") => {
      const orden = ordenes.find((o) => o.id === id);
      if (!orden) return;

      const { error } = await supabase
        .from("ordenes")
        .update({ estado: nuevoEstado })
        .eq("id", id);

      if (error) {
        console.error("Error cambiando estado:", error);
        toast.error("Error al cambiar el estado");
        return;
      }

      const { data: hInserted } = await supabase
        .from("historial_ordenes")
        .insert({
          orden_id: id,
          estado_anterior: orden.estado,
          estado_nuevo: nuevoEstado,
          nota,
        })
        .select()
        .single();

      const entry = hInserted ? mapHistorialFromDB(hInserted) : {
        id: crypto.randomUUID(),
        estadoAnterior: orden.estado,
        estadoNuevo: nuevoEstado,
        nota,
        fecha: new Date().toISOString(),
      };

      toast.success("Estado actualizado");
      setOrdenes((prev) =>
        prev.map((o) => {
          if (o.id !== id) return o;
          return {
            ...o,
            estado: nuevoEstado,
            historial: [...o.historial, entry],
            updatedAt: new Date().toISOString(),
          };
        })
      );
    },
    [ordenes, supabase]
  );

  const transitionOrden = useCallback(
    async (
      id: string,
      patch: Partial<OrdenTrabajo>,
      nuevoEstado: EstadoOrden,
      nota: string = ""
    ): Promise<OrdenTrabajo | null> => {
      const orden = ordenes.find((o) => o.id === id);
      if (!orden) return null;

      const dbData = mapOrdenToDB({ ...patch, estado: nuevoEstado });
      const { error } = await supabase
        .from("ordenes")
        .update(dbData)
        .eq("id", id);

      if (error) {
        console.error("Error actualizando y cambiando estado:", error);
        toast.error("Error al actualizar la orden");
        return null;
      }

      const { data: hInserted } = await supabase
        .from("historial_ordenes")
        .insert({
          orden_id: id,
          estado_anterior: orden.estado,
          estado_nuevo: nuevoEstado,
          nota,
        })
        .select()
        .single();

      const entry = hInserted
        ? mapHistorialFromDB(hInserted)
        : {
            id: crypto.randomUUID(),
            estadoAnterior: orden.estado,
            estadoNuevo: nuevoEstado,
            nota,
            fecha: new Date().toISOString(),
          };

      const normalizedTel =
        patch.clienteTelefono !== undefined
          ? normalizeArgentinaPhone(patch.clienteTelefono)
          : orden.clienteTelefonoNorm;

      const updated: OrdenTrabajo = {
        ...orden,
        ...patch,
        clienteTelefonoNorm: normalizedTel,
        estado: nuevoEstado,
        historial: [...orden.historial, entry],
        updatedAt: new Date().toISOString(),
      };

      toast.success("Orden actualizada");
      setOrdenes((prev) => prev.map((o) => (o.id === id ? updated : o)));
      return updated;
    },
    [ordenes, supabase]
  );

  const deleteOrden = useCallback(
    async (id: string) => {
      const target = ordenes.find((o) => o.id === id);
      const { error } = await supabase.from("ordenes").delete().eq("id", id);
      if (error) {
        console.error("Error eliminando orden:", error);
        toast.error("Error al eliminar la orden");
        return;
      }

      const storagePaths = (target?.fotosUrls || []).filter((p) => p && !p.startsWith("http"));
      if (storagePaths.length > 0) {
        await supabase.storage.from(ORDER_PHOTOS_BUCKET).remove(storagePaths);
      }

      toast.success("Orden eliminada");
      setOrdenes((prev) => prev.filter((o) => o.id !== id));
    },
    [ordenes, supabase]
  );

  const uploadOrderPhotos = useCallback(
    async (ordenId: string, files: File[]): Promise<string[]> => {
      if (!files.length) return [];

      const { data: currentRow, error: fetchError } = await supabase
        .from("ordenes")
        .select("fotos_urls")
        .eq("id", ordenId)
        .single();

      if (fetchError) {
        console.error("Error obteniendo fotos actuales:", fetchError);
        toast.error("No se pudieron verificar las fotos de la orden");
        return [];
      }

      const existing: string[] = Array.isArray(currentRow?.fotos_urls)
        ? (currentRow.fotos_urls as string[])
        : [];
      const remaining = MAX_ORDER_PHOTOS - existing.length;

      if (remaining <= 0) {
        toast.warning(`Máximo ${MAX_ORDER_PHOTOS} fotos por orden`);
        return existing;
      }

      let filesToProcess = files;
      if (files.length > remaining) {
        filesToProcess = files.slice(0, remaining);
        toast.warning(`Solo se subirán ${remaining} foto(s) para no superar el límite de ${MAX_ORDER_PHOTOS}`);
      }

      const uploadedPaths: string[] = [];
      let totalCompressedBytes = 0;
      let failedCount = 0;

      for (const file of filesToProcess) {
        try {
          const compressed = await compressOrderImage(file);
          const uniqueId =
            typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
              ? crypto.randomUUID().slice(0, 8)
              : Math.random().toString(36).slice(2, 10);
          const objectPath = `${ordenId}/${Date.now()}-${uniqueId}.${compressed.ext}`;

          const { error: uploadError } = await supabase.storage
            .from(ORDER_PHOTOS_BUCKET)
            .upload(objectPath, compressed.blob, {
              contentType: compressed.contentType,
              cacheControl: "31536000",
              upsert: false,
            });

          if (uploadError) {
            console.error("Error subiendo foto:", uploadError);
            failedCount += 1;
            continue;
          }

          uploadedPaths.push(objectPath);
          totalCompressedBytes += compressed.compressedSize;
        } catch (err) {
          console.error("Error comprimiendo/subiendo foto:", err);
          failedCount += 1;
        }
      }

      if (uploadedPaths.length === 0) {
        toast.error("No se pudo subir ninguna foto");
        return existing;
      }

      const nextPaths = [...existing, ...uploadedPaths];
      const { error: updateError } = await supabase
        .from("ordenes")
        .update({ fotos_urls: nextPaths })
        .eq("id", ordenId);

      if (updateError) {
        console.error("Error guardando rutas de fotos:", updateError);
        await supabase.storage.from(ORDER_PHOTOS_BUCKET).remove(uploadedPaths);
        toast.error("Se subieron pero no se pudieron asociar a la orden");
        return existing;
      }

      setOrdenes((prev) =>
        prev.map((o) =>
          o.id === ordenId
            ? { ...o, fotosUrls: nextPaths, updatedAt: new Date().toISOString() }
            : o
        )
      );

      const label = uploadedPaths.length === 1 ? "1 foto subida" : `${uploadedPaths.length} fotos subidas`;
      toast.success(`${label} (${formatFileSize(totalCompressedBytes)})`);
      if (failedCount > 0) {
        toast.error(`${failedCount} foto(s) no se pudieron procesar`);
      }

      return nextPaths;
    },
    [supabase]
  );

  const removeOrderPhoto = useCallback(
    async (ordenId: string, photoPath: string): Promise<void> => {
      const { data: currentRow, error: fetchError } = await supabase
        .from("ordenes")
        .select("fotos_urls")
        .eq("id", ordenId)
        .single();

      if (fetchError) {
        console.error("Error obteniendo fotos actuales:", fetchError);
        toast.error("Error al eliminar la foto");
        return;
      }

      const existing: string[] = Array.isArray(currentRow?.fotos_urls)
        ? (currentRow.fotos_urls as string[])
        : [];
      const nextPaths = existing.filter((p) => p !== photoPath);

      const { error: updateError } = await supabase
        .from("ordenes")
        .update({ fotos_urls: nextPaths })
        .eq("id", ordenId);

      if (updateError) {
        console.error("Error actualizando fotos de la orden:", updateError);
        toast.error("Error al eliminar la foto");
        return;
      }

      if (photoPath && !photoPath.startsWith("http")) {
        await supabase.storage.from(ORDER_PHOTOS_BUCKET).remove([photoPath]);
      }

      setOrdenes((prev) =>
        prev.map((o) =>
          o.id === ordenId
            ? { ...o, fotosUrls: nextPaths, updatedAt: new Date().toISOString() }
            : o
        )
      );
      toast.success("Foto eliminada");
    },
    [supabase]
  );

  const getSignedPhotoUrls = useCallback(
    async (paths: string[]): Promise<Record<string, string>> => {
      if (!paths.length) return {};

      const result: Record<string, string> = {};
      const storagePaths: string[] = [];

      for (const path of paths) {
        if (!path) continue;
        if (path.startsWith("http://") || path.startsWith("https://")) {
          result[path] = path;
        } else {
          storagePaths.push(path);
        }
      }

      if (storagePaths.length > 0) {
        const { data, error } = await supabase.storage
          .from(ORDER_PHOTOS_BUCKET)
          .createSignedUrls(storagePaths, 3600);

        if (error) {
          console.error("Error generando URLs firmadas:", error);
        } else if (Array.isArray(data)) {
          data.forEach((item: { path: string | null; signedUrl: string }, index: number) => {
            const key = item.path || storagePaths[index];
            if (key && item.signedUrl) {
              result[key] = item.signedUrl;
            }
          });
        }
      }

      return result;
    },
    [supabase]
  );

  const logManualNotification = useCallback(
    async (ordenId: string, estado: EstadoOrden) => {
      try {
        await supabase.from("notification_logs").insert({
          orden_id: ordenId,
          estado_enviado: estado,
          canal: "wa_manual",
        });
      } catch {
        // Best-effort non-blocking log
      }
    },
    [supabase]
  );

  const getStats = useCallback((): Partial<DashboardStats> => {
    const today = new Date().toDateString();
    const activas = ordenes.filter((o) => o.estado !== "entregado" && o.estado !== "rechazado").length;
    const completadasHoy = ordenes.filter(
      (o) =>
        o.estado === "entregado" &&
        new Date(o.updatedAt).toDateString() === today
    ).length;
    return { ordenesActivas: activas, ordenesCompletadasHoy: completadasHoy };
  }, [ordenes]);

  return {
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
    getStats,
  };
}