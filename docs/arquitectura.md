# Arquitectura, riesgos y decisiones

## Vista general

```
Navegador (React SPA)                                     Supabase (servicio externo)
┌───────────────────────────────────────────────┐         ┌──────────────────────────────────┐
│ paginas/ y componentes/   interfaz            │         │ Auth (GoTrue)   registro, sesión │
│        │                                      │  HTTPS  │ PostgREST       /rest/v1 + RPC   │
│ estado/  sesión, carrito, municipio           │ ──────> │ PostgreSQL      tablas + RLS     │
│        │                                      │         │   crear_pedidos, cancelar_pedido │
│ datos/   servicios (Supabase o ejemplo)  ─────┼─────────┘   (reglas de dinero/inventario)  │
│        │                                      │         └──────────────────────────────────┘
│ dominio/ reglas puras, sin interfaz ni red    │
│ observabilidad/ registro, fetchVigilado,      │
│                 disponibilidad                │
└───────────────────────────────────────────────┘
```

Sin `VITE_SUPABASE_URL`, `datos/` usa servicios en memoria (`*-ejemplo.ts`) con las mismas reglas. Así la app corre y
se prueba sin cuenta en Supabase.

## Responsabilidades

| Módulo | Responsable de | No hace |
|---|---|---|
| `src/dominio` | Reglas puras: filtros, cobertura, carrito, fechas y estados de pedidos, menú por rol | Red, interfaz, almacenamiento |
| `src/datos` | Hablar con Supabase o con los datos de ejemplo; traducir filas y errores al modelo de la app | Decidir qué se muestra |
| `src/estado` | Estado compartido del navegador: sesión, carrito (localStorage), municipio | Validar reglas de negocio de dinero |
| `src/paginas`, `src/componentes` | Interfaz, accesibilidad, mensajes para la persona | Calcular precios o inventario finales |
| `src/observabilidad` | Registro sin datos sensibles, tiempo límite y registro de la API, indicador de disponibilidad | Enviar datos a terceros |
| `supabase/migrations` | Esquema, RLS, funciones que crean y cancelan pedidos | — |
| `docker/`, `compose.yaml`, `Dockerfile` | Ejecutar todo localmente con un Supabase propio | — |
| `.github/workflows` | CI (calidad y artefactos) y CD (imagen, Release, despliegue aprobado) | — |

## Dependencias

| Dependencia | Para qué | Si falla |
|---|---|---|
| **Supabase** (Auth, PostgREST, PostgreSQL) | Cuentas, catálogo, pedidos, RLS | Mensaje «No pudimos cargar la información» con «Reintentar»; tiempo límite de 15 s; registro `api_*`; `/estado` lo muestra como «No responde» |
| `@supabase/supabase-js` | Cliente HTTP de Supabase | Sus reintentos internos están desactivados (ver decisión D2) |
| TanStack Query | Caché y reintento (1) de las consultas | — |
| React, React Router, Tailwind, lucide-react | Interfaz | — |
| localStorage | Carrito y preferencias | Si está bloqueado o lleno, la app sigue sin recordar ([`almacen.ts`](../src/estado/almacen.ts)) |
| GitHub Actions, GHCR | CI/CD y registro de imágenes | La entrega se detiene; nada se despliega sin pasar CI |
| Imágenes Docker (node, nginx-unprivileged, supabase/*) | Entorno reproducible | Versiones fijadas en `Dockerfile` y `compose.yaml` |

Las dependencias de código están fijadas en `package-lock.json` y CI instala con `npm ci`.

## Riesgos técnicos

| # | Riesgo | Impacto | Probabilidad | Mitigación implementada |
|---|---|---|---|---|
| **R1** | **Sobreventa o precios manipulados**: dos compras simultáneas toman la misma unidad, o el navegador envía otro precio o cantidad | Alto: dinero, inventario y confianza de las fincas | Media | Decisión D1 |
| R2 | **Supabase caído o lento** (servicio externo) | Alto: no se puede comprar | Media | Tiempo límite, un solo reintento, mensajes claros, `/estado`, registro (D2, [observabilidad.md](observabilidad.md)) |
| R3 | **Esquema desfasado**: el código espera tablas que el entorno aún no tiene (pasó con `pedidos`) | Medio: una pantalla falla | Alta | Migraciones versionadas; Docker las aplica solo; CD lo incluye como paso humano con verificación; el registro muestra el código `PGRST205` |
| R4 | **Credenciales expuestas**: la clave `service_role` en el frontend o un `.env` en git | Alto | Baja | Solo la clave publicable va en `VITE_*`; `.env*` en `.gitignore` y `.dockerignore`; el registro oculta claves y tokens |
| R5 | **Modo ejemplo y Supabase divergen** (la regla existe dos veces) | Medio: la demo muestra algo que producción no hace | Media | Las mismas reglas y mensajes se prueban en ambos (`pedidos.test.ts` y `base-de-datos.test.ts`) |

### Riesgo priorizado: R1

R1 es el primero porque es el único que, si ocurre, **produce un daño que no se arregla reintentando**. Se vende algo que
no existe, a un precio equivocado, y alguien tiene que devolver dinero o quedar mal con un cliente. R2 y R3 se ven de
inmediato y tienen arreglo; R1 puede pasar en silencio.

## Decisiones técnicas

### D1. Las reglas de dinero e inventario viven en la base de datos

**Decisión.** Crear y cancelar pedidos solo es posible con dos funciones SQL `security definer`: `crear_pedidos` y
`cancelar_pedido`. Las tablas `pedidos` y `pedido_lineas` solo se pueden **leer** (RLS y `revoke`). El navegador envía
qué producto y cuántas unidades; precio, envío, disponibilidad y fecha los decide el servidor. Todo ocurre en una
transacción que bloquea los productos (`for update`).

**Beneficios**

- Atomicidad: o se crean todos los pedidos y se descuenta todo el inventario, o nada.
- Concurrencia: dos compras al mismo tiempo no venden la misma unidad.
- Confianza: manipular la página no cambia precios ni salta validaciones.
- Una sola fuente de verdad, cubierta por pruebas que corren las migraciones reales (PGlite).

**Limitaciones**

- La lógica en PL/pgSQL es menos familiar para el equipo que TypeScript, y los errores llegan como texto (código
  `P0001`) que hay que traducir.
- El modo de ejemplo repite estas reglas en TypeScript (R5).
- Ata la solución a PostgreSQL. Es aceptable porque Supabase ya es PostgreSQL.

**Alternativas descartadas**

- Validar solo en el navegador: inseguro.
- Un backend propio (Node/Express): más piezas que desplegar y mantener para un MVP, sin ganar seguridad frente a las
  funciones con RLS.

### D2. Una sola capa de reintentos y tiempo límite para Supabase

Al probar la app con la API caída encontramos que supabase-js 2.119 reintenta por su cuenta (hasta 3 veces, con esperas
de 1, 2 y 4 s) y que TanStack Query reintenta otra vez encima. La persona veía «Cargando…» más de 6 s antes del mensaje
de error. Se desactivó el reintento de supabase-js (`db.retry: false`) y se agregó un tiempo límite de 15 s por llamada.
Ahora el mensaje aparece en 1,2–1,4 s.

- **Beneficio:** fallos visibles rápido, un solo lugar que decide cuántas veces se reintenta, registros más claros.
- **Limitación:** ante un 503 pasajero de PostgREST (caché de esquema cargando) se reintenta una vez en lugar de tres.

### D3. Sin backend propio ni servicio de monitoreo pagado

El registro va a la consola del navegador y a `/estado`, y la disponibilidad se mide desde el navegador y con `/salud`
en el contenedor. Es suficiente para el MVP y no envía datos a terceros. La limitación es que no hay un registro central
de todos los usuarios. El siguiente paso sería enviar los eventos `error` a un servicio como Sentry, o a una tabla de
Supabase con RLS de solo inserción.

### Decisiones de producto (equipo)

Están en el README («Principales decisiones del equipo»): un pedido por finca; el productor entrega; los estados Rechazado y Cancelado devuelven el inventario;
el productor no compra.
