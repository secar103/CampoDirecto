import type { LineaCarrito } from './carrito.ts';
import type { Municipio } from './tipos.ts';

export const ESTADOS_PEDIDO = ['recibido', 'preparando', 'en_camino', 'entregado', 'rechazado', 'cancelado'] as const;
export type EstadoPedido = (typeof ESTADOS_PEDIDO)[number];

export const ETIQUETA_ESTADO: Record<EstadoPedido, string> = {
  recibido: 'Recibido',
  preparando: 'En preparación',
  en_camino: 'En camino',
  entregado: 'Entregado',
  rechazado: 'Rechazado',
  cancelado: 'Cancelado',
};

/** El camino normal de un pedido. Rechazado y Cancelado lo cortan. */
export const SEGUIMIENTO = ['recibido', 'preparando', 'en_camino', 'entregado'] as const satisfies EstadoPedido[];

export interface LineaPedido {
  productoId: string;
  nombre: string;
  unidad: string;
  /** Precio del momento de la compra. */
  precio: number;
  cantidad: number;
}

export interface Pedido {
  id: string;
  numero: number;
  /** slug es null si la finca ya no está publicada: el pedido conserva su nombre. */
  finca: { id: string; slug: string | null; nombre: string };
  estado: EstadoPedido;
  motivoRechazo: string | null;
  /** Texto opcional del productor (decisión 1 del equipo). */
  conductor: string | null;
  entrega: {
    direccion: string;
    indicaciones: string;
    municipio: Municipio;
    /** AAAA-MM-DD */
    fecha: string;
    /** HH:MM */
    inicio: string;
    fin: string;
  };
  costoEnvio: number;
  subtotal: number;
  lineas: LineaPedido[];
  creadoEn: string;
}

export interface NuevoPedido {
  direccionId: string;
  fecha: string;
  horaInicio: string;
  lineas: LineaCarrito[];
}

export interface PedidoCreado {
  id: string;
  numero: number;
}

export interface ServicioPedidos {
  /** Del más reciente al más antiguo. */
  misPedidos(): Promise<Pedido[]>;
  /** Un pedido por finca, todo o nada. Los errores traen un mensaje para mostrar. */
  crear(datos: NuevoPedido): Promise<PedidoCreado[]>;
  cancelar(id: string): Promise<void>;
}

export const DIAS_DE_ENTREGA = 7;

export const totalPedido = (p: Pick<Pedido, 'subtotal' | 'costoEnvio'>) => p.subtotal + p.costoEnvio;
export const enCurso = (estado: EstadoPedido) => estado === 'recibido' || estado === 'preparando' || estado === 'en_camino';
/** Decisión 3 del equipo: solo antes de que la finca empiece a prepararlo. */
export const puedeCancelar = (estado: EstadoPedido) => estado === 'recibido' || estado === 'preparando';

export type MarcaPaso = 'hecho' | 'actual' | 'pendiente';

/** Pasos del seguimiento con su marca. null si el pedido salió del camino (rechazado o cancelado). */
export function pasosSeguimiento(estado: EstadoPedido): { estado: EstadoPedido; marca: MarcaPaso }[] | null {
  const posicion = SEGUIMIENTO.indexOf(estado as (typeof SEGUIMIENTO)[number]);
  if (posicion === -1) return null;
  const terminado = estado === 'entregado';
  return SEGUIMIENTO.map((e, i) => ({
    estado: e,
    marca: i < posicion || terminado ? 'hecho' : i === posicion ? 'actual' : 'pendiente',
  }));
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Días que se pueden elegir: de mañana a DIAS_DE_ENTREGA días. La base de datos aplica la misma regla. */
export function fechasDeEntrega(hoy: Date, dias = DIAS_DE_ENTREGA): string[] {
  return Array.from({ length: dias }, (_, i) => iso(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i + 1)));
}

const fechaLarga = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

/** "2026-12-15" → "martes, 15 de diciembre". */
export function formatoFecha(fecha: string) {
  const [a = 0, m = 1, d = 1] = fecha.split('-').map(Number);
  return fechaLarga.format(new Date(a, m - 1, d));
}

/** Separa los pedidos que siguen abiertos de los que ya terminaron. */
export function separarPedidos(pedidos: Pedido[]) {
  return { abiertos: pedidos.filter((p) => enCurso(p.estado)), cerrados: pedidos.filter((p) => !enCurso(p.estado)) };
}
