# CampoDirecto

**Del surco a tu mesa, sin intermediarios.**

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

CampoDirecto es una plataforma web donde las familias, los restaurantes y las tiendas de barrio del centro del Valle
del Cauca compran frutas, verduras y tubérculos **directamente a las fincas que los cultivan**. Saben quién lo produjo,
lo reciben en su casa el día y la hora que eligen, y pagan al recibir.

Proyecto incremental de Desarrollo de Software II, Universidad del Valle, sede Tuluá (2026-2).

## El problema

En el campo del Valle, un productor pequeño casi nunca le vende a quien se come lo que cultiva. Le vende a un
intermediario que fija el precio, y el producto pasa por varias manos antes de llegar a la tienda. El productor gana
poco y el comprador paga más por algo menos fresco, sin saber de dónde viene.

## Nuestra propuesta

Una tienda en línea donde cada producto tiene nombre y finca:

- **El comprador** ve el catálogo de fincas validadas, revisa si entregamos en su municipio, arma su carrito y elige
  cuándo recibir. Paga a la finca al recibir, en efectivo o por transferencia.
- **El productor** publica su finca y su cosecha, y recibe pedidos sin intermediarios.
- **CampoDirecto** valida que cada finca sea real antes de mostrarla y define las zonas, los horarios y el costo de
  entrega.

## Quién lo usa

| Persona | Qué necesita | Qué puede hacer hoy |
|---|---|---|
| **Visitante** | Saber qué hay y si le llega | Explorar productos y fincas, buscar y filtrar, verificar la cobertura de su municipio, armar un carrito |
| **Comprador** (familia, restaurante, tienda) | Comprar fresco y saber cuándo llega | Todo lo anterior, más comprar, seguir sus pedidos, cancelarlos a tiempo y guardar direcciones |
| **Productor** | Vender su cosecha a buen precio | Registrarse con su finca, que queda pendiente de validación |
| **Administrador** | Mantener la confianza | Validar productores (próxima fase) |

## Cómo funciona una compra

1. **Explora.** Busca «tomate», filtra por categoría o por tipo de cultivo (orgánico, agroecológico, tradicional) y abre
   la finca para conocer su historia.
2. **Verifica que le llega.** En «¿Dónde entregamos?» escribe su municipio y ve el costo de envío y los horarios.
3. **Arma el carrito.** Puede mezclar fincas; el carrito nunca deja pedir más de lo que hay.
4. **Ingresa o crea su cuenta** de comprador.
5. **Finaliza la compra.** Elige una de sus direcciones, un día entre mañana y los próximos 7 y un horario, y confirma.
   Se crea **un pedido por finca**, porque cada finca lleva el suyo.
6. **Sigue su pedido.** Recibido → En preparación → En camino → Entregado. Mientras esté en Recibido lo puede cancelar,
   y el producto vuelve a estar disponible.

| Finalizar compra | Mis pedidos |
|---|---|
| ![Pantalla de finalizar compra con dirección, día, horario y resumen por finca](docs/evidencias/finalizar-compra.png) | ![Mis pedidos: tres pedidos de tres fincas con su seguimiento](docs/evidencias/mis-pedidos.png) |

## Reglas que cumple

Lo que tiene que ver con dinero e inventario lo valida la base de datos, no el navegador: aunque alguien manipule la
página, estas reglas se cumplen.

| | Regla | Ejemplo |
|---|---|---|
| RN1 | Se entrega de **mañana a 7 días** (hora de Colombia) | Hoy 11 dic.: el 12 sí, el 18 sí, el 19 no |
| RN2 | **No se vende más de lo que hay**, ni dos veces la misma unidad | Quedan 80 kg y piden 999: «Solo quedan 80 kg de Cebolla larga. Ajusta la cantidad.» |
| RN3 | Solo se **cancela** antes de que la finca empiece a prepararlo | En preparación: «Este pedido ya no se puede cancelar…» |
| RN4 | **Un pedido por finca**, cada uno con su envío y con los precios del servidor | Tomate de La Esperanza + cilantro de El Mirador = 2 pedidos |
| RN5 | Solo **compradores** compran, a **sus** direcciones con cobertura y en horarios de la zona | Un productor que intenta comprar: «Solo las cuentas de comprador pueden hacer pedidos.» |
| RN6 | El público solo ve **fincas validadas** | Una finca nueva solo la ve su dueño |
| RN7 | Un pedido **rechazado** siempre lleva el motivo | — |

Cada regla, con casos válidos, de rechazo y límite y la prueba que la cubre:
[docs/reglas-de-negocio.md](docs/reglas-de-negocio.md).

## Cómo está construido

```
Navegador: React + TypeScript                                Supabase
  páginas y componentes ─► dominio (reglas puras)            Auth ── cuentas y sesión
                           datos (Supabase o ejemplo) ─────► PostgREST ── API sobre la base de datos
                           estado (sesión, carrito)          PostgreSQL ── tablas con RLS y las funciones
                           observabilidad (registros)          crear_pedidos / cancelar_pedido
```

- **Frontend:** React 19, React Router, TanStack Query y Tailwind CSS, compilado con Vite.
- **Datos:** Supabase (PostgreSQL con seguridad por filas). Supabase es la única API externa: aporta las cuentas y la
  base de datos sin que tengamos que mantener un servidor. Si no responde, la app lo dice en ~1,3 s con un botón para
  reintentar, y el problema queda registrado.
- **Modo de ejemplo:** sin configurar Supabase, la app funciona con fincas, productos y cuentas de ejemplo y las mismas
  reglas. Sirve para desarrollar, probar y hacer demostraciones.

**Principales decisiones del equipo**

1. **Las reglas de dinero e inventario viven en la base de datos.** Crear y cancelar pedidos son funciones SQL que
   corren en una sola transacción y bloquean los productos. Así evitamos el riesgo que priorizamos: vender lo que no
   hay o a un precio equivocado. El costo es que esa lógica queda en SQL, que es menos familiar para el equipo.
2. **Un pedido por finca**, porque cada productor entrega lo suyo.
3. **Pago contra entrega**: no guardamos datos de pago.
4. **El productor entrega**; el conductor es un texto opcional.
5. **Rechazado** (con motivo) y **Cancelado** (solo antes de prepararse) devuelven el inventario.
6. **Un productor no compra** con su misma cuenta.
7. **La cobertura es de la plataforma**, no de cada finca.

Responsabilidades, dependencias, los cinco riesgos que identificamos y por qué priorizamos uno:
[docs/arquitectura.md](docs/arquitectura.md).

## Cómo cuidamos la calidad

- **137 pruebas automáticas.** Las de base de datos corren nuestras migraciones reales y las reglas de seguridad sobre
  PostgreSQL en memoria. Detalle, riesgos cubiertos y una prueba fallida demostrada: [docs/pruebas.md](docs/pruebas.md).
- **Integración continua.** El workflow revisa tipos y lint, corre las pruebas, construye la app y prueba la imagen
  Docker, y un tercer job levanta el stack completo de `compose` (base de datos, Auth, API y frontend) y lo comprueba
  (informativo: no es un check obligatorio de la protección). Corre en cada Pull Request y en cada push a `main`, y `main` está protegido: exige 1 aprobación y los dos checks.
- **Entrega continua.** Al etiquetar una versión (`v0.1.0`), el workflow vuelve a correr CI, publica la imagen en GHCR
  y crea el Release con el zip de la app. El despliegue solo es automático si existe el secreto `DEPLOY_HOOK_URL`; sin
  él (como en `v0.1.0`) el job avisa de que se hace a mano. El entorno `produccion` tiene revisores obligatorios, pero
  la espera de aprobación se ejerció con `v0.1.1`: el job de despliegue se detuvo hasta que un revisor lo aprobó ([ejecución](https://github.com/secar103/CampoDirecto/actions/runs/49071939595)). Ver
  [docs/entrega-continua.md](docs/entrega-continua.md).
- **Dónde está cada cosa.** Este repositorio (`secar103/CampoDirecto`) es el de entrega. Nació como fork de
  [`Walterlozano/CampoDirecto`](https://github.com/Walterlozano/CampoDirecto), donde se desarrolló el producto y se
  fusionó el [PR 1 de observabilidad](https://github.com/Walterlozano/CampoDirecto/pull/1); allí no pudimos habilitar
  Actions por falta de permisos de administrador, así que el resto del trabajo continuó aquí.
- **Estado del servicio.** La página `/estado` muestra si los datos responden, qué versión corre y los últimos eventos,
  sin datos personales. El contenedor expone `/salud` y `/version.json`. Escenario de fallo investigado:
  [docs/observabilidad.md](docs/observabilidad.md).

## Probarlo

Con Node.js 22.18 o superior:

```bash
npm install
npm run dev      # http://localhost:5173 con datos de ejemplo
npm test         # las 137 pruebas
```

En *Ingresar* hay un acceso rápido con cuentas de ejemplo (comprador, productor y administrador).

Para usar datos reales en Supabase o levantar todo con Docker: **[docs/instalacion.md](docs/instalacion.md)**.

## Avance

| Fase | Qué incluye | Estado |
|---|---|---|
| 1. Base | Sistema visual, menú por rol, accesibilidad | ✅ Lista |
| 2. Explorar | Catálogo, búsqueda y filtros, fincas, cobertura | ✅ Lista |
| 3. Cuentas | Registro, ingreso, perfil, direcciones | ✅ Lista |
| 4. Comprar | Carrito, finalizar compra, mis pedidos | ✅ Lista |
| 5. Vender y seguir | Panel del productor: preparar, enviar, entregar o rechazar pedidos | Pendiente |
| 6. Completar | Validación de productores, reporte de problemas | Pendiente |

## Equipo

| Integrante | GitHub |
|---|---|
| Walter Lozano Pelaez | [@Walterlozano](https://github.com/Walterlozano) |
| Juan Fernando Jimenez Garcia | [@Nandojg24](https://github.com/Nandojg24) |
| Sebastian Cardona Murillo | [@secar103](https://github.com/secar103) |

Cómo trabajamos (ramas, commits y revisión de Pull Requests): [CONTRIBUTING.md](CONTRIBUTING.md).

## Documentación

| | |
|---|---|
| [Instalación y ejecución](docs/instalacion.md) | Modo de ejemplo, Supabase, Docker, configuración y comandos |
| [Reglas de negocio](docs/reglas-de-negocio.md) | Cada regla con casos válidos, de rechazo y límite |
| [Arquitectura](docs/arquitectura.md) | Responsabilidades, dependencias, riesgos y decisiones |
| [Pruebas](docs/pruebas.md) | Qué cubre cada grupo y cómo se ve un fallo |
| [Observabilidad](docs/observabilidad.md) | Estado del servicio, registros y un escenario de fallo |
| [Entrega continua](docs/entrega-continua.md) | Del cambio a la versión entregada |
| [Sustentación](docs/sustentacion.md) | Guion de la demostración |
