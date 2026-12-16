// === Utilidades ===

/**
 * Convierte un texto al formato Sentence Case.
 * La primera letra en mayúscula, el resto en minúsculas.
 * Preserva siglas (palabras de 2-4 letras totalmente en mayúsculas, ej: ML, USD, GAS).
 */
export function toSentenceCase(text: string): string {
  if (!text) return text;
  const trimmed = text.trim();
  if (!trimmed) return trimmed;

  // Dividir en palabras y preservar siglas
  const words = trimmed.split(/\s+/);
  const normalized = words.map((word, index) => {
    // Preservar siglas: palabras de 2-4 letras completamente en mayúsculas
    if (/^[A-Z0-9]{2,4}$/.test(word)) return word;
    // Primera palabra: primera letra mayúscula, resto minúsculas
    if (index === 0) {
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    }
    // Resto de palabras: todo en minúsculas
    return word.toLowerCase();
  });

  return normalized.join(' ');
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatUSD(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function calcularPrecioSugerido(
  costoUSD: number,
  costoPesos: number,
  cotizacion: number,
  margen: number
): { costoBase: number; precioSugerido: number } {
  // El costo base es el mayor entre: costo manual en pesos, o costo USD * cotización
  const costoDesdeUSD = costoUSD > 0 && cotizacion > 0 ? costoUSD * cotizacion : 0;
  const costoBase = Math.max(costoPesos, costoDesdeUSD);
  const precioSugerido = costoBase > 0 ? Math.round(costoBase * (1 + margen / 100)) : 0;
  return { costoBase, precioSugerido };
}

export const CATEGORIA_LABELS: Record<string, string> = {
  heladera: 'Heladera',
  lavarropas: 'Lavarropas',
  repuesto: 'Repuesto',
  otro: 'Otro',
};

export const ESTADO_PRODUCTO_LABELS: Record<string, string> = {
  nuevo: 'Nuevo',
  reparado: 'Reparado',
  en_reparacion: 'En reparación',
  para_repuesto: 'Para repuesto',
};

export const ESTADO_ORDEN_LABELS: Record<string, string> = {
  recibido: 'Recibido',
  en_diagnostico: 'En diagnóstico',
  presupuestado: 'Presupuestado',
  aprobado: 'Aprobado',
  en_reparacion: 'En reparación',
  listo: 'Listo para retirar',
  entregado: 'Entregado',
  rechazado: 'Rechazado',
};

export const ESTADO_PRODUCTO_COLORS: Record<string, string> = {
  nuevo: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  reparado: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  en_reparacion: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  para_repuesto: 'bg-red-500/20 text-red-400 border-red-500/30',
};

export const ESTADO_ORDEN_COLORS: Record<string, string> = {
  recibido: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  en_diagnostico: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  presupuestado: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
  aprobado: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
  en_reparacion: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  listo: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  entregado: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  rechazado: 'bg-red-500/20 text-red-400 border-red-500/30',
};

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

/**
 * Normaliza teléfonos argentinos a formato internacional sin "+" (ej: 5491149723221).
 */
export function normalizeArgentinaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';

  let cleaned = digits.replace(/^00/, '');

  if (cleaned.startsWith('549') && cleaned.length >= 12) {
    return cleaned;
  }

  if (cleaned.startsWith('54')) {
    cleaned = cleaned.slice(2).replace(/^0/, '');
    if (cleaned.startsWith('9')) {
      return `54${cleaned}`;
    }
    if (/^\d{2,4}15\d{6,8}$/.test(cleaned) && cleaned.length === 12) {
      cleaned = cleaned.replace(/^(\d{2,4})15/, '$1');
    }
    return `549${cleaned}`;
  }

  cleaned = cleaned.replace(/^0/, '');

  if (cleaned.startsWith('1115') && cleaned.length === 12) {
    cleaned = `11${cleaned.slice(4)}`;
  } else if (cleaned.startsWith('15') && cleaned.length === 10) {
    cleaned = `11${cleaned.slice(2)}`;
  } else if (cleaned.length === 8) {
    cleaned = `11${cleaned}`;
  } else if (/^\d{2,4}15\d{6,8}$/.test(cleaned) && cleaned.length === 12) {
    cleaned = cleaned.replace(/^(\d{2,4})15/, '$1');
  }

  return `549${cleaned}`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const norm = normalizeArgentinaPhone(phone);
  if (!norm || norm.length < 12) return '';
  return `https://wa.me/${norm}?text=${encodeURIComponent(message)}`;
}

export function buildOrderWhatsAppMessage(
  orden: {
    numeroOrden?: number;
    clienteNombre: string;
    equipo: string;
    marca?: string;
    estado: string;
    presupuesto?: number;
    garantiaHasta?: string;
  },
  trackingUrl: string
): string {
  const orderRef = orden.numeroOrden ? `Orden #${orden.numeroOrden}` : 'tu orden';
  const equipoDesc = [orden.equipo, orden.marca].filter(Boolean).join(' ');
  const nombre = orden.clienteNombre.split(' ')[0] || orden.clienteNombre;

  if (orden.estado === 'recibido') {
    return `Hola ${nombre}, te escribimos de RM Servicio Técnico. Registramos ${orderRef} por tu ${equipoDesc}. Podés seguir el estado acá: ${trackingUrl}`;
  }
  if (orden.estado === 'presupuestado') {
    const monto = orden.presupuesto && orden.presupuesto > 0 ? ` El presupuesto es de ${formatCurrency(orden.presupuesto)}.` : '';
    return `Hola ${nombre}, ya tenemos el diagnóstico de tu ${equipoDesc} (${orderRef}).${monto} Confirmános por este medio si querés avanzar. Detalle: ${trackingUrl}`;
  }
  if (orden.estado === 'listo') {
    const monto = orden.presupuesto && orden.presupuesto > 0 ? ` Total: ${formatCurrency(orden.presupuesto)} (10% OFF en efectivo).` : '';
    return `Hola ${nombre}, tu ${equipoDesc} (${orderRef}) ya está listo.${monto} Escribinos para coordinar el retiro o entrega. Estado: ${trackingUrl}`;
  }
  if (orden.estado === 'entregado') {
    const garantia = orden.garantiaHasta ? ` Garantía válida hasta ${formatDate(orden.garantiaHasta)}.` : '';
    return `Hola ${nombre}, gracias por confiar en RM Servicio Técnico. Tu ${equipoDesc} (${orderRef}) figura como entregado.${garantia} Comprobante online: ${trackingUrl}`;
  }

  const label = ESTADO_ORDEN_LABELS[orden.estado] || orden.estado;
  return `Hola ${nombre}, actualizamos ${orderRef} (${equipoDesc}) al estado "${label}". Podés ver el detalle acá: ${trackingUrl}`;
}

export const DEFAULT_MARGENES: Record<string, number> = {
  heladera: 40,
  lavarropas: 40,
  repuesto: 60,
  otro: 50,
};
