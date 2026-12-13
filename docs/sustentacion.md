# Guía de sustentación

Duración sugerida: unos 20 minutos. Ensayar una vez completa antes del día.

**Equipo y responsables de la presentación.** Cada integrante explica solo lo que desarrolló o revisó:

| Parte | Quién presenta |
|---|---|
| 1. Producto y recorrido | Walter Lozano (creó el producto) |
| 2. Reglas y pruebas | Walter Lozano |
| 3. Arquitectura y riesgos | Walter Lozano |
| 4. Del cambio a la entrega (Git, CI, artefacto, CD) | Sebastián Cardona: CI/CD, artefactos, CD y fallo de la demo. Juan Fernando Jiménez: el PR de observabilidad y su revisión |
| 5. Docker y observabilidad | Sebastián Cardona: Docker y los arreglos del stack. Juan Fernando Jiménez: `/estado`, `/salud` y el escenario de API caída |

## Antes de empezar (preparación)

- [ ] `npm ci` hecho; `npm test` en verde (137 pruebas).
- [ ] App abierta con `npm run dev` en modo ejemplo (sin `.env.local`) o conectada a Supabase.
- [ ] Este repositorio es el de entrega (fork de `Walterlozano/CampoDirecto`, donde se fusionó el PR 1 de
      observabilidad). Explicar por qué: en el original no se pudo habilitar Actions sin permisos de administrador.
- [ ] Pestañas abiertas: la app, la ejecución exitosa de CI, la ejecución fallida de la demo, el Release `v0.1.0` y el
      PR 1 original con su revisión.
- [ ] Si Docker funciona en el equipo, `docker compose up -d --build` ya levantado (la primera vez tarda).

## 1. Producto y recorrido principal (5 min)

1. **Propósito**: conectar productores del Valle del Cauca con compradores, sin intermediarios.
2. **Recorrido de compra completo** (modo ejemplo):
   1. Inicio → «¿Dónde entregamos?»: escribir *Tuluá* (cubierto) y *Cali* (sin cobertura). Es RN5.
   2. Productos → buscar «tomate» y filtrar por categoría.
   3. Ingresar → acceso rápido «Comprador de ejemplo».
   4. Agregar productos de **dos fincas distintas**. Intentar pasar de lo disponible: el carrito no deja (RN2).
   5. Carrito → «Finalizar compra»: dirección, día (solo de mañana a 7 días, RN1), horario, pago contra entrega.
   6. Confirmar: se crean **2 pedidos**, uno por finca (RN4), con mensaje de éxito.
   7. Mis pedidos: seguimiento Recibido → En preparación → En camino → Entregado. Cancelar uno (RN3) y ver que pasa al
      historial y que el inventario vuelve.
3. **Edición**: Mi cuenta → cambiar nombre y teléfono; agregar o quitar una dirección.
4. **Errores comprensibles**: ingresar con una contraseña mala; en el registro, un correo inválido.

## 2. Reglas de negocio y pruebas (4 min)

1. Abrir [reglas-de-negocio.md](reglas-de-negocio.md) y mostrar RN2 con su tabla de casos válidos, inválidos y límite.
2. Ejecutar solo esas pruebas:

   ```bash
   npx vitest run pruebas/base-de-datos.test.ts -t "rechaza"
   ```

3. **Prueba fallida en vivo**: en `src/dominio/pedidos.ts`, cambiar `puedeCancelar` para que acepte `'preparando'`.
   Ejecutar `npx vitest run pruebas/pedidos.test.ts`: falla «solo se cancela lo recibido». Deshacer con
   `git checkout -- src/dominio/pedidos.ts` y ejecutar otra vez: en verde.
4. Explicar que, aunque esa regla de la interfaz se rompa, la base de datos sigue protegiendo (decisión D1).

## 3. Arquitectura y riesgos (3 min)

Con [arquitectura.md](arquitectura.md):

- Capas: `dominio` (reglas puras), `datos` (Supabase o ejemplo), `estado`, interfaz y `observabilidad`.
- Riesgos R1–R5. **R1 priorizado** (sobreventa o precios manipulados) y por qué.
- **Decisión D1**: funciones SQL transaccionales con bloqueo. Beneficios y limitaciones.
- Opcional: mostrar `crear_pedidos` en `supabase/migrations/20261211000000_pedidos.sql` (`for update` y el cálculo de
  precios en el servidor).

## 4. De un cambio de código a la entrega (5 min)

Hacerlo en vivo con un cambio pequeño y seguro, por ejemplo un texto en `src/paginas/Pedidos.tsx`:

```bash
git switch main && git pull
git switch -c fix/texto-pedidos
# editar el texto
npm run lint && npm test
git commit -am "fix(pedidos): texto más claro en el historial"
git push -u origin fix/texto-pedidos
```

1. Abrir el PR: se llena la plantilla (problema, cambios, cómo comprobar, qué revisar).
2. **CI**: mostrar los checks «Tipos, lint, pruebas y build» e «Imagen Docker y prueba de humo», y que la protección de
   `main` impide fusionar sin ellos y sin una aprobación.
3. **Revisión humana**: mostrar la observación técnica de la revisión del PR 1 original (el ciclo en `describirError`) y cómo se
   resolvió.
4. **Artefactos**: abrir `campodirecto-web-<sha>` y `version.json`. En eventos `pull_request`, `github.sha` identifica
   el merge temporal probado, que puede diferir del SHA de la rama.
5. **Falla demostrada**: mostrar la ejecución en rojo de `demo/prueba-fallida`: fallan las pruebas, los jobs de build
   y Docker se omiten, no se publica el artefacto web y solo queda el reporte JUnit.
6. **Entrega**: mostrar la ejecución de CD de la etiqueta `v0.1.0` y su Release, y explicar
   [entrega-continua.md](entrega-continua.md). No crear una etiqueta en vivo. El entorno `produccion` tiene revisores,
   y su espera de aprobación se ejerció con `v0.1.1`: el despliegue se detuvo hasta que un revisor lo aprobó.

## 5. Docker y observabilidad (3 min)

1. **Docker** ([instalacion.md](instalacion.md), sección Docker): `docker compose ps` con todo en *healthy*. Abrir http://localhost:8080 y
   http://localhost:8080/salud.
   - Persistencia: crear una cuenta, ejecutar `docker compose down && docker compose up -d` y comprobar que la cuenta
     sigue.
   - Si el equipo no tiene Docker: mostrar el job «Imagen Docker y prueba de humo» de CI, que construye y arranca el
     contenedor.
2. **Disponibilidad**: abrir `/estado` («Disponible», con su tiempo y versión).
3. **Escenario de fallo** ([observabilidad.md](observabilidad.md)): mostrar la captura de `/estado` con la API caída y
   los registros JSON. Explicar cómo se investiga: versión → evento → ruta y código → acción. Remarcar que no aparecen
   correos, tokens ni la clave.

## Preguntas probables

| Pregunta | Respuesta corta |
|---|---|
| ¿Por qué no un backend propio? | Las funciones SQL con RLS dan atomicidad y seguridad sin otra pieza que desplegar (D1) |
| ¿Qué pasa si Supabase se cae? | Mensaje claro en ~1,3 s, «Reintentar», `/estado` en rojo, eventos en el registro (D2) |
| ¿Dónde están las credenciales? | `.env` y `.env.local`, fuera de git; en GitHub como variables (solo las públicas). La clave `service_role` nunca sale del servidor |
| ¿Cómo saben qué versión está desplegada? | `/version.json` y `/estado`; la imagen lleva el sha y la etiqueta |
| ¿Qué no está automatizado? | Revisar el PR, decidir la entrega, aprobar el despliegue y aplicar migraciones en producción |
| ¿Qué falta? | Panel del productor (fase 5), reporte de problemas, registro central de errores |
