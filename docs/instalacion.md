# Instalación y ejecución

Guía técnica para poner a correr CampoDirecto: en modo de ejemplo, conectado a Supabase o con Docker. La descripción
del proyecto está en el [README](../README.md).

## Modo de ejemplo (sin configurar nada)

Requiere Node.js 22.18 o superior (CI usa Node 24).

```bash
npm install
npm run dev
```

Sin configurar nada, la app usa datos y cuentas de ejemplo (en *Ingresar* hay un acceso rápido por rol). Las cuentas de
ejemplo viven en memoria y se borran al recargar.

## Conectar Supabase (datos reales)

1. Creen un proyecto en Supabase.
2. En **SQL Editor**, ejecuten en este orden los archivos de `supabase/migrations`: `20261123000000_catalogo.sql`,
   `20261123010000_cuentas.sql` y `20261211000000_pedidos.sql`. Después, `supabase/seed.sql`.
3. En **Authentication > URL Configuration**, pongan `http://localhost:5173` como Site URL y agreguen
   `http://localhost:5173/cuenta` y `http://localhost:5173/restablecer` como Redirect URLs.
4. Creen `.env.local` con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (la clave **publicable**). Al final de
   `.env.example` están las dos líneas de ejemplo.
5. Reinicien `npm run dev`.

El registro solo crea compradores y productores. Para nombrar un administrador, regístrenlo como comprador y en SQL
Editor ejecuten:

```sql
update public.perfiles set rol = 'administrador'
where id = (select id from auth.users where email = 'correo-de-la-persona');
```

La clave secreta (`service_role`) nunca va en el proyecto: todo lo que empieza por `VITE_` queda visible en el
navegador.

### Configuración

| Variable | Dónde | Para qué | ¿Secreta? |
|---|---|---|---|
| `VITE_SUPABASE_URL` | `.env.local` | URL del proyecto de Supabase | No (va al navegador) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env.local` | Clave publicable | No (protegida por RLS) |
| `VITE_VERSION` | CI | Commit que se muestra en `/version.json` y `/estado` | No |
| `POSTGRES_PASSWORD`, `JWT_SECRET`, `ANON_KEY`, `SERVICE_ROLE_KEY` | `.env` (Docker) | Supabase propio en contenedores; los genera `npm run docker:env` | **Sí** |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `URL_PRODUCCION` | Variables de GitHub | Build y verificación de CD | No |
| `DEPLOY_HOOK_URL` | Secreto de GitHub (opcional) | Disparar el despliegue | **Sí** |

`.env` y `.env.local` están en `.gitignore` y `.dockerignore`. `.env.example` solo tiene nombres y valores no secretos.

## Docker (todo en contenedores)

Levanta la app completa en este equipo, con un Supabase propio en contenedores (no hace falta una cuenta en
supabase.com). Requiere Docker Desktop (o Docker Engine) con Compose v2.

```bash
npm run docker:env        # una sola vez: crea .env con contraseñas y claves aleatorias
docker compose up -d --build
```

| Dirección | Qué es |
|---|---|
| http://localhost:8080 | La app |
| http://localhost:8080/salud y `/version.json` | Salud del contenedor y versión (para identificarla: `APP_VERSION=$(git rev-parse --short HEAD) docker compose up -d --build`) |
| http://localhost:8000 | API (Auth en `/auth/v1`, REST en `/rest/v1`) |
| http://localhost:8025 | Correos de confirmación y de restablecer contraseña (Mailpit) |
| `localhost:54322` | PostgreSQL, usuario `postgres`, contraseña `POSTGRES_PASSWORD` de `.env` |

Servicios (`compose.yaml`):

| Servicio | Imagen | Papel |
|---|---|---|
| `frontend` | `Dockerfile` (Node → nginx sin root) | Sirve `dist`; la URL y la clave anon se incrustan al construir |
| `api` | nginx | Puerta de entrada: exige `apikey`, aplica CORS para `SITE_URL` y enruta a `auth` y `rest` |
| `auth` | `supabase/gotrue` | Registro, ingreso y correos |
| `rest` | `postgrest/postgrest` | Las consultas de la app, con RLS |
| `db` | `supabase/postgres` | PostgreSQL con los roles y el esquema `auth` de Supabase; datos en el volumen `db-data` |
| `migraciones` | `supabase/postgres` | Aplica `supabase/migrations` y `seed.sql` en cada arranque; solo lo que falta |
| `correo` | `axllent/mailpit` | Recibe los correos de Auth |

Orden de arranque: `db` → `auth` y `rest` → `migraciones` → `api` → `frontend`. Si una migración falla, se revierte
entera, `api` no arranca y el error queda en `docker compose logs migraciones`.

| Comando | Qué hace |
|---|---|
| `docker compose up -d --build` | Construye y arranca todo en segundo plano |
| `docker compose ps` | Estado y salud de cada servicio |
| `docker compose logs -f api auth` | Registros en vivo (sin nombres: todos) |
| `docker compose stop` / `start` | Detiene / reanuda sin borrar contenedores |
| `docker compose down` | Detiene y borra contenedores y redes; **los datos se conservan** |
| `docker compose down -v` | Lo anterior y además **borra la base de datos** |
| `docker compose build --no-cache frontend` | Reconstruye el frontend desde cero |
| `docker compose up -d --build frontend` | Reconstruye solo el frontend (tras cambiar `src` o la URL/clave) |
| `docker compose run --rm migraciones` | Aplica migraciones nuevas sin reiniciar nada |
| `docker compose exec db psql -U postgres` | Consola SQL |
| `docker build --target pruebas .` | Lint y pruebas dentro de Docker (para CI) |

Notas:

- `.env` tiene los secretos y no se sube (está en `.gitignore` y `.dockerignore`). `SERVICE_ROLE_KEY` salta RLS: nunca
  va al frontend.
- La contraseña de PostgreSQL se fija al crear el volumen. Si generan un `.env` nuevo, borren antes la base con
  `docker compose down -v`.
- Para nombrar un administrador usen el `update` de la sección anterior en `docker compose exec db psql -U postgres`.
- Por defecto los puertos solo escuchan en `127.0.0.1`. Para abrir la app a otro equipo, cambien `BIND_ADDRESS`,
  `SUPABASE_PUBLIC_URL`, `SITE_URL` y `ADDITIONAL_REDIRECT_URLS` en `.env` y reconstruyan el frontend.
- El volumen de datos es de desarrollo. En producción pongan HTTPS delante de `frontend` y `api`, y un SMTP real en
  `SMTP_*`.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Revisa tipos y genera `dist` (con `version.json`) |
| `npm run preview` | Sirve `dist` en local |
| `npm test` | Todas las pruebas |
| `npm run typecheck` | Solo revisión de tipos |
| `npm run lint` | Revisión de código |
| `npm run seed:generar` | Regenera `supabase/seed.sql` desde `src/datos/ejemplo.ts` |
| `npm run docker:env` | Crea `.env` para Docker con secretos aleatorios (no sobrescribe uno existente) |

## Estructura del código

- `src/dominio`: reglas sin interfaz (filtros, cobertura, carrito, pedidos y menú por rol).
- `src/datos`: acceso a datos, cuentas y pedidos (Supabase o ejemplo).
- `src/estado`: sesión, carrito y municipio de entrega.
- `src/observabilidad`: registro, llamadas vigiladas a la API e indicador de disponibilidad.
- `src/componentes` y `src/paginas`: interfaz.
- `supabase`: esquema, políticas RLS, funciones de pedidos y datos iniciales.
- `pruebas`: pruebas automatizadas (Vitest).
- `docker`: configuración de nginx (frontend y API) y scripts de la base de datos para Docker.
- `.github`: workflows de CI/CD y plantilla de Pull Request.
- `docs`: arquitectura, reglas, pruebas, observabilidad, entrega continua, sustentación y descripciones de PR.

