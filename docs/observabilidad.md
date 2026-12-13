# Observabilidad

## Qué hay

| Pieza | Dónde | Para qué |
|---|---|---|
| **Indicador de disponibilidad** | Página `/estado` (enlace en el pie: «Estado del servicio») | Consulta pequeña y pública (zonas de entrega), con tiempo medido: **Disponible**, **Responde lento** (≥ 2 s) o **No responde**. Muestra también la fuente de datos y la versión |
| **Salud del contenedor** | `GET /salud` → `{"estado":"ok","servicio":"frontend"}` | Healthcheck de Docker, prueba de humo en CI y verificación tras desplegar |
| **Versión desplegada** | `GET /version.json` → `{"version":"<commit>","construido":"…"}` | Saber qué commit está corriendo; CD lo compara con el que acaba de entregar |
| **API (Docker)** | `GET :8000/health` | Salud del gateway nginx |
| **Registro de eventos** | Consola del navegador (una línea JSON por evento) y últimos 50 en `/estado` | Investigar fallos |
| **Errores controlados** | `ErrorInesperado`, `Fallo`, `MensajeError` | La persona ve qué pasó y qué hacer; nunca una página en blanco ni un error técnico |

Código: [`src/observabilidad/`](../src/observabilidad/), [`ErrorInesperado.tsx`](../src/componentes/ErrorInesperado.tsx),
[`Estado.tsx`](../src/paginas/Estado.tsx).

## Eventos registrados

| Evento | Nivel | Cuándo | Datos |
|---|---|---|---|
| `app_iniciada` | info | Al cargar la app | ruta |
| `api_error` | aviso (4xx) / error (5xx) | Supabase responde con error | método, **ruta sin parámetros**, estado HTTP, código técnico (`PGRST205`, `42501`, `invalid_credentials`…), ms |
| `api_sin_respuesta` | error | Pasan 15 s sin respuesta | método, ruta, ms, límite |
| `api_inalcanzable` | error | No hay red o el servidor no existe | método, ruta, ms, motivo |
| `api_lenta` | aviso | Respuesta correcta que tardó ≥ 3 s | método, ruta, ms |
| `consulta_fallida` | error | Una consulta falla tras su reintento | nombre de la consulta (sin id de usuario), error |
| `accion_fallida` | aviso / error | Falla un formulario (ingresar, pedir, cancelar…) | ruta, error con su causa técnica |
| `error_interfaz` | error | Una pantalla falla al dibujarse | código que ve la persona, ruta, error, componentes |
| `error_no_controlado`, `promesa_rechazada` | error | Error que nadie atrapó | error |
| `disponibilidad` | info / aviso / error | Al medir en `/estado` | estado, ms |

Todos llevan `momento`, `nivel`, `evento` y `version` (el commit).

### Qué nunca se registra

[`limpiar`](../src/observabilidad/registro.ts) se aplica a todo lo que se escribe:

- Las claves `correo`, `email`, `contrasena`, `password`, `token`, `clave`, `apikey`, `authorization`, `secret`,
  `telefono`, `direccion`, `indicaciones` y `nombre` se reemplazan por `[oculto]`, a cualquier profundidad del objeto.
- Dentro de los textos, los correos pasan a `[correo]`, los JWT a `[token]`, las claves `sb_publishable_…` y
  `sb_secret_…` a `[clave]`, y los UUID a `[id]`.
- De las URL solo se guarda la ruta (`/rest/v1/pedidos`). Los parámetros (`?comprador_id=eq.…`) se descartan.
- No se guarda el cuerpo de las respuestas, solo su código técnico.

Las pruebas de [`observabilidad.test.ts`](../pruebas/observabilidad.test.ts) comprueban cada uno de estos casos.

## Escenario de fallo demostrado: Supabase no responde

**Cómo reproducirlo.** Construir la app apuntando a un servidor que no existe y abrirla:

```bash
VITE_SUPABASE_URL=http://127.0.0.1:9 VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_de_prueba VITE_VERSION=demo-fallo npm run build
npm run preview        # abrir http://localhost:4173/productos y luego /estado
```

(En PowerShell: `$env:VITE_SUPABASE_URL="http://127.0.0.1:9"`, y así con cada variable, antes de `npm run build`.)

**Qué ve la persona.** En `/productos` aparece «No pudimos cargar la información. Revisa tu conexión e inténtalo de
nuevo.» con el botón «Reintentar». En `/estado`, «Datos: No responde».

**Qué ve el equipo.** Salida real de la consola del navegador en una sola ejecución (11 dic. 2026). Se ve el primer intento, el único reintento un segundo después y la consulta marcada como fallida. El mensaje apareció a los 1,35 s:

```json
{"momento":"2026-12-12T04:41:56.550Z","nivel":"info","evento":"app_iniciada","version":"demo-fallo","ruta":"/productos"}
{"momento":"2026-12-12T04:41:56.627Z","nivel":"error","evento":"api_inalcanzable","version":"demo-fallo","metodo":"GET","ruta":"/rest/v1/productos","ms":4,"motivo":"Failed to fetch"}
{"momento":"2026-12-12T04:41:56.628Z","nivel":"error","evento":"api_inalcanzable","version":"demo-fallo","metodo":"GET","ruta":"/rest/v1/municipios","ms":4,"motivo":"Failed to fetch"}
{"momento":"2026-12-12T04:41:57.629Z","nivel":"error","evento":"api_inalcanzable","version":"demo-fallo","metodo":"GET","ruta":"/rest/v1/productos","ms":1,"motivo":"Failed to fetch"}
{"momento":"2026-12-12T04:41:57.630Z","nivel":"error","evento":"consulta_fallida","version":"demo-fallo","consulta":"productos","error":{"tipo":"Error","mensaje":"TypeError: Failed to fetch"}}
```

![Página /estado con la API caída](evidencias/estado-api-caida.png)

**Cómo investigarlo**

1. **¿Qué versión?** `version` en cada línea, o `/version.json`. Confirma que se mira el despliegue correcto.
2. **¿Qué falló?** `api_inalcanzable` con `ms` de 1–3: la conexión se rechaza al instante, así que la URL o el servidor
   no existen. Si fuera `api_sin_respuesta` con 15000 ms, el servidor existe pero no contesta. Si fuera `api_error` con un
   `estadoHttp`, el servidor responde con un error: ir al paso 4.
3. **¿Es general o de una pantalla?** Si fallan todas las rutas (`/rest/v1/productos`, `/rest/v1/municipios`…), el
   problema es de conexión o configuración. Revisar `VITE_SUPABASE_URL`, el estado del proyecto en el panel de Supabase
   y la red.
4. **Códigos frecuentes de `api_error`**

   | Código | Significado | Qué hacer |
   |---|---|---|
   | `PGRST205` (404) | La tabla no existe en ese entorno | Aplicar la migración que falta (riesgo R3) |
   | `42501` (401/403) | Sin permiso por RLS o `grant` | Revisar la sesión y las políticas; para `anon` en `pedidos` es lo esperado |
   | `P0001` (400) | Una regla de negocio rechazó la acción | Es normal; el mensaje ya se mostró a la persona |
   | `invalid_credentials` | Correo o contraseña incorrectos | Es normal |
   | 5xx | Falla de Supabase | Revisar el estado del servicio de Supabase |

5. **¿Volvió?** `/estado` y «Comprobar de nuevo». En Docker: `docker compose ps` (salud de cada servicio) y
   `docker compose logs api auth rest`.

**Lo que este escenario encontró.** Antes de la decisión D2 ([arquitectura.md](arquitectura.md)), el mensaje tardaba
más de 6 s y la misma llamada aparecía repetida con esperas de 1, 2 y 4 s: eran los reintentos internos de supabase-js.
Con D2, el mensaje aparece en 1,2–1,4 s (tres mediciones con Chrome automatizado). La prueba «sin red, la consulta falla de
inmediato» evita que vuelva a pasar.

## Otro caso real: tabla protegida

Una consulta sin sesión a la tabla de pedidos del proyecto en la nube (11 dic. 2026) respondió
`401 {"code":"42501","message":"permission denied for table pedidos"}`. Es lo esperado: la tabla existe y un visitante
no puede leerla. En la app eso quedaría como `api_error` con `codigo: "42501"`.

## Límites actuales

- Los eventos quedan en cada navegador; no hay un registro central (ver D3 en [arquitectura.md](arquitectura.md)).
- `/estado` mide desde el navegador de quien la abre, no desde un monitor externo. Para producción conviene un monitor
  externo, como UptimeRobot, contra `/salud` y una consulta pública de Supabase.
