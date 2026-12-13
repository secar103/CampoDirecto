# PR 1 · Observabilidad: registro, errores controlados y disponibilidad

**Rama:** `feature/observabilidad` → `main`

## Problema

Cuando algo fallaba no quedaba rastro. Supabase caído, una tabla sin migrar o un error de interfaz solo mostraban un
mensaje genérico o una página en blanco, y el equipo no tenía cómo saber qué pasó. Tampoco había un indicador de
disponibilidad ni forma de saber qué versión estaba desplegada. Al probar con la API caída apareció además un problema
real: la persona esperaba más de 6 s antes de ver el error, por reintentos duplicados.

## Cambios

- `src/observabilidad/registro.ts`: registro JSON por evento (consola y últimos 50 en memoria). Oculta correos, nombres,
  direcciones, teléfonos, tokens, claves e identificadores.
- `src/observabilidad/api.ts` (`fetchVigilado`): tiempo límite de 15 s para Supabase; registra errores HTTP con su
  código técnico, fallos de red y respuestas lentas, guardando solo la ruta.
- `ErrorInesperado`: si una pantalla falla al dibujarse, se muestra un mensaje con código en vez de una página en blanco.
- Consultas (`QueryCache`) y formularios (`useEnvio`) que fallan quedan en el registro con su causa técnica.
- Página `/estado` (enlace en el pie): disponibilidad (disponible, lento o caído), fuente de datos, versión y últimos
  eventos.
- nginx: `/salud` y `/version.json`; el healthcheck de Docker usa `/salud`.
- **Corrección:** `db.retry: false` en supabase-js. Ahora reintenta solo TanStack Query, y el error aparece en unos
  1,3 s en lugar de más de 6 s.
- 16 pruebas nuevas, dos de ellas de integración (cliente Supabase real + servicio + registro).

## Cómo comprobarlo

1. `npm ci && npm test`: 137 pruebas en verde.
2. `npm run dev`, abrir `/estado`: con datos de ejemplo dice «Disponible».
3. Simular la API caída:

   ```bash
   VITE_SUPABASE_URL=http://127.0.0.1:9 VITE_SUPABASE_PUBLISHABLE_KEY=x npm run build && npm run preview
   ```

   Con la vista previa en marcha, abre `/productos`: debe aparecer «No pudimos cargar la información» en menos de 2 s.
   En F12 deben verse eventos JSON `api_inalcanzable` y `consulta_fallida`; luego abre `/estado`, que debe decir «No responde».
4. Buscar en esos registros un correo, un token o la clave: no debe aparecer ninguno.

## Qué revisar con cuidado

- La lista de claves sensibles en `registro.ts`: ¿falta alguna?
- `db.retry: false`: ante un 503 pasajero de PostgREST se reintenta una vez en lugar de tres (decisión D2 en
  `docs/arquitectura.md`).
- `/estado` es pública. Solo muestra eventos del propio navegador, ya limpios.
