"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  Trash2,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ZoomIn,
} from "lucide-react";
import { MAX_ORDER_PHOTOS } from "@/lib/imageCompression";

interface OrderPhotosGalleryProps {
  ordenId: string;
  photoPaths: string[];
  getSignedPhotoUrls: (paths: string[]) => Promise<Record<string, string>>;
  onUploadFiles: (ordenId: string, files: File[]) => Promise<string[]>;
  onRemovePhoto: (ordenId: string, photoPath: string) => Promise<void>;
  compact?: boolean;
}

export default function OrderPhotosGallery({
  ordenId,
  photoPaths,
  getSignedPhotoUrls,
  onUploadFiles,
  onRemovePhoto,
  compact = false,
}: OrderPhotosGalleryProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingUrls, setLoadingUrls] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removingPath, setRemovingPath] = useState<string | null>(null);
  const [confirmDeletePath, setConfirmDeletePath] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const pathsKey = photoPaths.join("|");

  useEffect(() => {
    let cancelled = false;

    async function fetchUrls() {
      if (photoPaths.length === 0) {
        setSignedUrls({});
        setLoadingUrls(false);
        return;
      }

      setLoadingUrls(true);
      const urls = await getSignedPhotoUrls(photoPaths);
      if (!cancelled) {
        setSignedUrls(urls);
        setLoadingUrls(false);
      }
    }

    void fetchUrls();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathsKey, getSignedPhotoUrls]);

  useEffect(() => {
    if (!confirmDeletePath) return;
    const timer = window.setTimeout(() => setConfirmDeletePath(null), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmDeletePath]);

  useEffect(() => {
    if (lightboxIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowLeft" && photoPaths.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + photoPaths.length) % photoPaths.length
        );
      } else if (e.key === "ArrowRight" && photoPaths.length > 1) {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % photoPaths.length));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, photoPaths.length]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setUploading(true);
    try {
      await onUploadFiles(ordenId, files);
    } finally {
      setUploading(false);
      if (cameraInputRef.current) cameraInputRef.current.value = "";
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    }
  };

  const handleDeleteTap = async (path: string) => {
    if (confirmDeletePath !== path) {
      setConfirmDeletePath(path);
      return;
    }

    setConfirmDeletePath(null);
    setRemovingPath(path);
    try {
      await onRemovePhoto(ordenId, path);
      setLightboxIndex(null);
    } finally {
      setRemovingPath(null);
    }
  };

  const canAddMore = photoPaths.length < MAX_ORDER_PHOTOS;
  const activePath = lightboxIndex !== null ? photoPaths[lightboxIndex] : null;
  const activeUrl = activePath ? signedUrls[activePath] : null;

  return (
    <div className={compact ? "space-y-3" : "space-y-3 pt-1"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-rm-text-muted uppercase tracking-wider font-semibold">
            Fotos de ingreso ({photoPaths.length}/{MAX_ORDER_PHOTOS})
          </p>
          {!compact && (
            <p className="text-xs text-rm-text-muted mt-0.5">
              Se comprimen automáticamente en tu celular antes de subir
            </p>
          )}
        </div>

        {canAddMore && (
          <div className="flex items-center gap-2">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => void handleFilesSelected(e.target.files)}
              className="hidden"
            />

            <button
              type="button"
              disabled={uploading}
              onClick={() => cameraInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-rm-blue hover:bg-rm-blue-dark disabled:opacity-60 transition-all active:scale-95"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              Sacar foto
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => galleryInputRef.current?.click()}
              className="btn-glass flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-60 active:scale-95"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              Galería
            </button>
          </div>
        )}
      </div>

      {uploading && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 text-xs text-blue-800 bg-blue-100 border border-blue-300 dark:text-rm-blue dark:bg-rm-blue/10 dark:border-rm-blue/20 rounded-xl px-3 py-2"
        >
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>Comprimiendo y subiendo fotos...</span>
        </div>
      )}

      {photoPaths.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] py-5 px-4 text-center text-xs text-rm-text-muted">
          Todavía no hay fotos cargadas para esta orden.
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          {photoPaths.map((path, index) => {
            const url = signedUrls[path];
            const isRemoving = removingPath === path;
            const awaitingConfirm = confirmDeletePath === path;

            return (
              <div
                key={path}
                className="relative aspect-square rounded-xl overflow-hidden bg-white/5 border border-white/10 group"
              >
                {url ? (
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    className="w-full h-full block"
                    aria-label={`Ampliar foto ${index + 1}`}
                    title={`Ampliar foto ${index + 1}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Foto de ingreso ${index + 1}`}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute bottom-1.5 left-1.5 p-1 rounded-lg bg-black/70 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                      <ZoomIn className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    {loadingUrls ? (
                      <Loader2 className="w-5 h-5 animate-spin text-rm-text-muted" />
                    ) : (
                      <span className="text-xs text-rm-text-muted px-2 text-center">Sin vista previa</span>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isRemoving || uploading}
                  onClick={() => void handleDeleteTap(path)}
                  aria-label={
                    awaitingConfirm
                      ? "Confirmar eliminación de foto"
                      : `Eliminar foto ${index + 1}`
                  }
                  title={awaitingConfirm ? "Tocar de nuevo para confirmar" : "Eliminar foto"}
                  className={`absolute top-1.5 right-1.5 rounded-lg text-white transition-colors disabled:opacity-60 ${
                    awaitingConfirm
                      ? "bg-red-600 px-2 py-1 text-xs font-bold shadow-md"
                      : "p-1.5 bg-black/70 hover:bg-red-600"
                  }`}
                >
                  {isRemoving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : awaitingConfirm ? (
                    "¿Borrar?"
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {lightboxIndex !== null && activePath && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visor de fotos de la orden"
          className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="w-full max-w-4xl flex items-center justify-between text-white mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-sm font-semibold text-white">
              Foto {lightboxIndex + 1} de {photoPaths.length}
            </span>
            <div className="flex items-center gap-2">
              {activeUrl && (
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Abrir foto en nueva pestaña"
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Abrir en nueva pestaña"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Cerrar visor"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                title="Cerrar visor"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            className="relative max-w-4xl w-full max-h-[80vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {photoPaths.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex(
                    (lightboxIndex - 1 + photoPaths.length) % photoPaths.length
                  )
                }
                aria-label="Foto anterior"
                className="absolute left-2 z-10 p-2.5 rounded-full bg-black/70 hover:bg-black text-white transition-colors"
                title="Foto anterior"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {activeUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeUrl}
                alt={`Foto ampliada ${lightboxIndex + 1}`}
                className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-2xl"
              />
            ) : (
              <div className="p-12 text-white text-sm">Cargando imagen...</div>
            )}

            {photoPaths.length > 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % photoPaths.length)}
                aria-label="Foto siguiente"
                className="absolute right-2 z-10 p-2.5 rounded-full bg-black/70 hover:bg-black text-white transition-colors"
                title="Foto siguiente"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
