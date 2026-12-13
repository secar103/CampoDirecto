# Pruebas

```bash
npm test            # todas (Vitest)
npx vitest          # modo observación mientras se programa
npx vitest run pruebas/pedidos.test.ts   # un archivo
```

No necesitan Supabase ni Docker. Las de base de datos aplican las migraciones reales sobre PostgreSQL en memoria
([PGlite](https://pglite.dev)), con los roles, el esquema `auth` y RLS de Supabase simulados.

## Resultado actual

Ejecución del 13 dic. 2026, commit `f20b40c` de `feature/observabilidad`: **137 pruebas, 137 correctas, 0 fallidas, en 9
archivos**. CI guarda el mismo resultado como artefacto `reporte-pruebas-<sha>` (formato JUnit).

| Archivo | Pruebas | Qué cubre | Tipo |
|---|---|---|---|
| `base-de-datos.test.ts` | 36 | Migraciones, seed, RLS, cuentas, y las funciones `crear_pedidos` y `cancelar_pedido` (RN1–RN7) | Integración: SQL real + roles + RLS |
| `dominio.test.ts` | 14 | Formato, búsqueda, filtros, cobertura, menú por rol, carrito (RN2) | Unitarias |
| `pedidos.test.ts` | 9 | Reglas de pedidos (RN1, RN3), servicio de ejemplo de punta a punta, traducción de Supabase | Unitarias + integración |
| `observabilidad.test.ts` | 16 | Ocultamiento de datos sensibles, registro de la API, tiempo límite, disponibilidad, fallo de API y causas cíclicas | Unitarias + integración |
| `cuentas.test.ts` | 2 | Registro, ingreso, perfil, direcciones; rutas seguras tras ingresar | Integración (modo ejemplo) |
| `docker.test.ts` | 5 | Secretos generados, `.env.example` sin secretos, coherencia de `compose.yaml` | Configuración |
| `contraste.test.ts`, `documentacion.test.ts`, `accesibilidad.test.ts` | 55 | Contraste WCAG de la paleta, preferencias de accesibilidad | Unitarias |

### Pruebas de integración entre componentes

1. **Base de datos** (`base-de-datos.test.ts > pedidos`): migraciones, políticas RLS, funciones SQL y varios usuarios
   juntos. Por ejemplo, «si una línea falla no se crea ningún pedido» comprueba la atomicidad entre `pedidos`,
   `pedido_lineas` y `productos`.
2. **Cliente Supabase + servicio + registro** (`observabilidad.test.ts > integración`): usa el cliente real de
   supabase-js con la red simulada. Comprueba que un `PGRST205` llega a la persona como «Revisa tu conexión» y al
   registro como `api_error` con su código, sin la clave.
3. **Servicio de pedidos de ejemplo + cuentas** (`pedidos.test.ts > pedidos de demostración`): ingresa, crea pedidos de
   varias fincas, comprueba el inventario y cancela.

## Riesgos cubiertos

| Riesgo ([arquitectura.md](arquitectura.md)) | Pruebas que lo cubren |
|---|---|
| R1 Sobreventa o precios manipulados | 12 casos «rechaza … sin dejar nada a medias»; «si una línea falla no se crea ningún pedido»; «crea un pedido por finca con los precios del servidor…»; «cada quien ve solo sus pedidos y nadie los escribe directamente» |
| R2 Supabase caído o lento | «corta una llamada que no responde y lo registra»; «registra cuando no hay red»; «sin red, la consulta falla de inmediato…»; «indicador de disponibilidad» |
| R3 Esquema desfasado | Todas las de base de datos aplican **todas** las migraciones desde cero; «seed.sql está al día con los datos de ejemplo»; «si falta la tabla de pedidos, la persona ve un mensaje claro…» |
| R4 Credenciales expuestas | «.env.example no trae secretos…»; «limpia correos, tokens, claves e ids…»; «registra un error HTTP… sin la consulta ni la clave» |
| R5 Modo ejemplo y Supabase divergen | Los mismos casos y mensajes en `pedidos.test.ts` (ejemplo) y `base-de-datos.test.ts` (SQL) |

## Demostración de una prueba fallida

### 1. Se rompe a propósito una regla de negocio

Se cambió RN3 para que también se pueda cancelar un pedido **en preparación**:

```diff
- export const puedeCancelar = (estado: EstadoPedido) => estado === 'recibido';
+ export const puedeCancelar = (estado: EstadoPedido) => estado === 'recibido' || estado === 'preparando';
```

Salida real de `npx vitest run pruebas/pedidos.test.ts` (11 dic. 2026):

```
 ❯ pruebas/pedidos.test.ts (9 tests | 1 failed) 39ms
   ❯ reglas de pedidos (4)
     × solo se cancela lo recibido 5ms

 FAIL  pruebas/pedidos.test.ts > reglas de pedidos > solo se cancela lo recibido
AssertionError: expected true to be false // Object.is equality

- Expected
+ Received

- false
+ true

 ❯ pruebas/pedidos.test.ts:31:32
     29|     expect(puedeCancelar('recibido')).toBe(true);
     30|     for (const e of ['preparando', 'en_camino', 'entregado', 'rechazad…
     31|       expect(puedeCancelar(e)).toBe(false);
       |                                ^

 Test Files  1 failed (1)
      Tests  1 failed | 8 passed (9)
```

Aunque esta regla de la interfaz se rompiera y llegara a producción, la base de datos seguiría rechazando la
cancelación. Lo cubre la prueba «no se cancela un pedido en preparación…», que sigue pasando: es la decisión D1.

En CI, una prueba fallida deja el job `calidad` en rojo, el job `docker` no corre y no se genera el artefacto. Para
verlo en GitHub está la rama `demo/prueba-fallida`, que contiene exactamente este cambio (ver
[sustentacion.md](sustentacion.md)). **Esa rama no se fusiona.**

### 2. Una prueba que falló de verdad y encontró un problema

La prueba «sin red, la consulta falla de inmediato (un intento…)» se escribió después de ver el problema en el
navegador. Sin la corrección (`db.retry: false`), falla así:

```
× sin red, la consulta falla de inmediato (un intento; los reintentos los decide TanStack Query) 5004ms
Tests  1 failed | 13 passed (14)
```

La consulta seguía reintentando por dentro y superó el límite de 5 s de la prueba. Con la corrección, pasa en
milisegundos (commit `fix(observabilidad): una sola capa de reintentos…`).
