import type { Categoria, Producto } from '../dominio/tipos.ts';
import { dibujoDe } from './ilustraciones.tsx';

const FONDO: Record<Categoria, string> = {
  verduras: 'from-verde-claro to-relleno',
  frutas: 'from-ambar-claro to-relleno',
  tuberculos: 'from-tierra-claro to-relleno',
};

/** El nombre casi siempre está al lado: solo se describe la foto cuando es el contenido principal. */
export function ImagenProducto({
  producto,
  className = '',
  alt = '',
}: {
  producto: Producto;
  className?: string;
  alt?: string;
}) {
  // Las fotos van sobre blanco, igual que su estudio; el degradado de la categoría es solo para los dibujos.
  // Así una foto con transparencia (PNG sin fondo) se ve igual que las demás.
  const fondo = producto.imagenUrl ? 'bg-fondo' : `bg-linear-to-b ${FONDO[producto.categoria]}`;
  return (
    <div className={`overflow-hidden ${fondo} ${className}`}>
      {producto.imagenUrl ? (
        <img
          src={producto.imagenUrl}
          alt={alt}
          loading="lazy"
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <svg
          viewBox="0 0 160 120"
          className="size-full p-[6%] transition-transform duration-300 group-hover:scale-105"
          aria-hidden="true"
        >
          {dibujoDe(producto.slug, producto.categoria)}
        </svg>
      )}
    </div>
  );
}
