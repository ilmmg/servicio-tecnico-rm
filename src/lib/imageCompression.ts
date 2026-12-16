export const ORDER_PHOTOS_BUCKET = "orden-fotos";
export const MAX_ORDER_PHOTOS = 6;

export interface CompressedImageResult {
  blob: Blob;
  ext: "webp" | "jpg";
  contentType: "image/webp" | "image/jpeg";
  originalSize: number;
  compressedSize: number;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function loadHtmlImage(file: File): Promise<{ img: HTMLImageElement; objectUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("No se pudo decodificar la imagen."));
    };
    img.src = objectUrl;
  });
}

function isLikelyImageFile(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  return /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i.test(file.name);
}

/**
 * Redimensiona y comprime una foto de ingreso del lado del cliente antes de subirla a Supabase Storage.
 * Usa createImageBitmap cuando está disponible para respetar la orientación EXIF de móviles.
 */
export async function compressOrderImage(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<CompressedImageResult> {
  if (!isLikelyImageFile(file)) {
    throw new Error(`El archivo "${file.name}" no es una imagen válida.`);
  }

  const maxDimension = options?.maxDimension ?? 1280;
  const webpQuality = options?.quality ?? 0.78;
  const jpegQuality = Math.min(0.85, Math.max(webpQuality, 0.8));

  let bitmap: ImageBitmap | null = null;
  let imgElement: HTMLImageElement | null = null;
  let objectUrl: string | null = null;
  let srcWidth = 0;
  let srcHeight = 0;

  try {
    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(file);
        srcWidth = bitmap.width;
        srcHeight = bitmap.height;
      } catch {
        bitmap = null;
      }
    }

    if (!bitmap) {
      const loaded = await loadHtmlImage(file);
      imgElement = loaded.img;
      objectUrl = loaded.objectUrl;
      srcWidth = imgElement.naturalWidth || imgElement.width;
      srcHeight = imgElement.naturalHeight || imgElement.height;
    }

    if (!srcWidth || !srcHeight) {
      throw new Error("Dimensiones de imagen inválidas.");
    }

    const largestSide = Math.max(srcWidth, srcHeight);
    const scale = largestSide > maxDimension ? maxDimension / largestSide : 1;
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("No se pudo inicializar el lienzo de compresión.");
    }

    if (bitmap) {
      ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    } else if (imgElement) {
      ctx.drawImage(imgElement, 0, 0, targetWidth, targetHeight);
    }

    const webpBlob = await canvasToBlob(canvas, "image/webp", webpQuality);
    if (webpBlob && webpBlob.size > 0 && webpBlob.type === "image/webp") {
      return {
        blob: webpBlob,
        ext: "webp",
        contentType: "image/webp",
        originalSize: file.size,
        compressedSize: webpBlob.size,
      };
    }

    const jpegBlob = await canvasToBlob(canvas, "image/jpeg", jpegQuality);
    if (jpegBlob && jpegBlob.size > 0) {
      return {
        blob: jpegBlob,
        ext: "jpg",
        contentType: "image/jpeg",
        originalSize: file.size,
        compressedSize: jpegBlob.size,
      };
    }

    throw new Error("No se pudo comprimir la imagen.");
  } finally {
    if (bitmap) bitmap.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
