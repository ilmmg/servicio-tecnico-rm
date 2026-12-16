// === Tipos de Logística Interna ===

export type Categoria = 'heladera' | 'lavarropas' | 'repuesto' | 'otro';
export type EstadoProducto = 'nuevo' | 'reparado' | 'en_reparacion' | 'para_repuesto';
export type EstadoOrden =
  | 'recibido'
  | 'en_diagnostico'
  | 'presupuestado'
  | 'aprobado'
  | 'en_reparacion'
  | 'listo'
  | 'entregado'
  | 'rechazado';
export type ModalidadServicio = 'taller' | 'domicilio';

export interface Producto {
  id: string;
  nombre: string;
  categoria: Categoria;
  estado: EstadoProducto;
  precio: number;
  costoUSD: number;
  costoPesos: number;
  cantidad: number;
  ubicacion: string;
  imagen?: string;
  notas: string;
  publicadoEnML?: boolean;
  linkML?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HistorialEntry {
  id: string;
  estadoAnterior: EstadoOrden | null;
  estadoNuevo: EstadoOrden;
  nota: string;
  fecha: string;
}

export interface OrdenTrabajo {
  id: string;
  numeroOrden?: number;
  publicToken?: string;
  modalidad: ModalidadServicio;
  clienteNombre: string;
  clienteTelefono: string;
  clienteTelefonoNorm: string;
  clienteDireccion: string;
  equipo: string;
  marca: string;
  modelo: string;
  accesorios: string;
  fotosUrls: string[];
  problemaReportado: string;
  diagnostico: string;
  estado: EstadoOrden;
  fechaIngreso: string;
  fechaEstimada: string;
  garantiaHasta: string;
  presupuesto: number;
  historial: HistorialEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicOrdenResult {
  orden: {
    id: string;
    numero_orden?: number;
    public_token?: string;
    modalidad?: ModalidadServicio;
    equipo: string;
    marca: string;
    modelo: string;
    estado: EstadoOrden;
    diagnostico?: string;
    presupuesto?: number;
    fecha_ingreso?: string;
    fecha_estimada?: string | null;
    garantia_hasta?: string | null;
  };
  historial: Array<{
    id: string;
    estado_nuevo: EstadoOrden;
    nota: string;
    fecha: string;
  }>;
}

export interface DashboardStats {
  totalProductos: number;
  totalUnidades: number;
  ordenesActivas: number;
  ordenesCompletadasHoy: number;
  valorStock: number;
  stockBajo: number;
}

export interface AppSettings {
  cotizacionDolar: number;
  margenGlobal: number;
}

export type CanalVenta = 'local' | 'mercadolibre' | 'instagram' | 'otro';
export type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'mercadopago';

export interface VentaItem {
  productoId: string;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
}

export interface Venta {
  id: string;
  items: VentaItem[];
  total: number;
  canal: CanalVenta;
  metodoPago: MetodoPago;
  clienteNombre?: string;
  fecha: string;
}
