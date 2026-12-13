# Reglas de negocio

Cada regla dice dónde se aplica y qué prueba la cubre. Las reglas de dinero e inventario se aplican **en la base de
datos** (funciones `crear_pedidos` y `cancelar_pedido` de
[`20261211000000_pedidos.sql`](../supabase/migrations/20261211000000_pedidos.sql)). La interfaz las repite para avisar
antes, pero no confía en el navegador: un usuario que manipule la página no puede saltárselas.

Las pruebas de base de datos corren las migraciones reales sobre PostgreSQL en memoria (PGlite), con los roles y RLS de
Supabase. Los nombres entre comillas son los de las pruebas.

## RN1. Fecha de entrega: de mañana a 7 días

Se entrega desde el día siguiente hasta 7 días después, contados en hora de Colombia (UTC−5 fijo).

| Caso | Ejemplo (hoy = 11 dic.) | Resultado |
|---|---|---|
| Válido | 12 dic. (mañana) | Se crea el pedido |
| Válido, límite superior | 18 dic. (hoy + 7) | Se crea el pedido |
| Inválido | 11 dic. (hoy) | «Elige una fecha de entrega entre mañana y los próximos 7 días.» |
| Inválido, límite | 19 dic. (hoy + 8) | El mismo mensaje |
| Límite de calendario | Hoy 28 dic. a las 23:30 | Ofrece del 29 dic. al 4 ene.: cruza mes y año |

Dónde: `crear_pedidos` (servidor) y `fechasDeEntrega` en [`src/dominio/pedidos.ts`](../src/dominio/pedidos.ts) (opciones
de la interfaz).
Pruebas: «rechaza una fecha de hoy / una fecha lejana sin dejar nada a medias» (base de datos) y «ofrece de mañana a siete
días, también al cambiar de mes y de año» (dominio).

## RN2. No se vende más de lo disponible

Cada cantidad es un entero de 1 a 1000 y no supera lo disponible (si el inventario tiene decimales, cuenta la parte
entera). Al confirmar, el inventario se descuenta en la misma transacción. Dos compras simultáneas no pueden vender la
misma unidad, porque los productos se bloquean (`for update`) hasta terminar.

| Caso | Ejemplo (Cebolla larga, quedan 80 kg) | Resultado |
|---|---|---|
| Válido | 3 kg | Pedido creado; quedan 77 kg |
| Válido, límite | 80 kg | Pedido creado; quedan 0 kg |
| Inválido | 999 kg | «Solo quedan 80 kg de Cebolla larga. Ajusta la cantidad.» |
| Inválido | Producto agotado | «Habichuela se agotó. Quítalo de tu carrito para continuar.» |
| Inválido | `1.5` o `"2"` | «Revisa las cantidades de tu carrito.» |
| Inválido | Mismo producto dos veces | «Revisa tu carrito: hay productos repetidos.» |
| Límite (carrito) | Agregar 100 + 100 con 120 disponibles | El carrito queda en 120 |
| Atomicidad | Una línea válida y otra inválida | No se crea **ningún** pedido ni se descuenta nada |

Dónde: `crear_pedidos` (servidor), `limitar`/`agregar` en [`src/dominio/carrito.ts`](../src/dominio/carrito.ts) (carrito).
Pruebas: «rechaza más de lo disponible / un producto agotado / cantidades con decimales / cantidades como texto /
productos repetidos», «si una línea falla no se crea ningún pedido», «crea un pedido por finca con los precios del
servidor y descuenta el inventario» (base de datos); «acumula sin pasar de lo disponible», «no agrega agotados y quita al
llegar a cero» (dominio).

## RN3. Cancelar solo antes de que la finca prepare el pedido

El comprador cancela mientras el pedido está en **Recibido**. Al cancelar, el inventario vuelve a la finca.

| Caso | Estado del pedido | Resultado |
|---|---|---|
| Válido | Recibido | Pasa a Cancelado y el inventario vuelve |
| Inválido | En preparación, En camino o Entregado | «Este pedido ya no se puede cancelar: la finca ya empezó a prepararlo.» |
| Inválido | Pedido de otra persona | «No encontramos ese pedido.» (no revela que existe) |
| Límite | Ya cancelado o rechazado | No se puede cancelar dos veces ni devolver inventario dos veces |

Dónde: `cancelar_pedido` (servidor), `puedeCancelar` (interfaz).
Pruebas: «el comprador cancela antes de que se prepare y el inventario vuelve», «no se cancela un pedido en preparación,
y un rechazo siempre lleva motivo» (base de datos), «solo se cancela lo recibido» (dominio).

## RN4. Un pedido por finca

Un carrito con productos de varias fincas genera un pedido por finca. Cada pedido lleva su propio costo de envío y los
precios que tiene el servidor en ese momento, no los que mande el navegador.

| Caso | Carrito | Resultado |
|---|---|---|
| Válido | Tomate (La Esperanza) + Cilantro (El Mirador) | 2 pedidos, cada uno con envío |
| Límite | Una sola finca | 1 pedido |
| Límite | 51 productos distintos | «Un pedido admite hasta 50 productos distintos.» |

Pruebas: «crea un pedido por finca con los precios del servidor y descuenta el inventario» (base de datos), «crea un
pedido por finca, descuenta el inventario y cancela devolviéndolo» (modo ejemplo).

## RN5. Quién puede comprar y a dónde se entrega

- Solo una cuenta de **comprador** crea pedidos. Un productor no compra con su cuenta (decisión 4 del equipo), y sin
  sesión no hay pedidos.
- La dirección debe ser una de las guardadas por esa persona, en un municipio con zona de entrega **activa**.
- El horario debe ser una de las ventanas de entrega de esa zona.

| Caso | Resultado |
|---|---|
| Comprador, su dirección en Tuluá, 8:00 a. m. | Pedido creado |
| Cuenta de productor | «Solo las cuentas de comprador pueden hacer pedidos.» |
| Dirección de otra persona | «Elige una de tus direcciones guardadas.» |
| Horario 9:00 a. m. (no existe) | «Elige uno de los horarios de entrega de tu zona.» |

Pruebas: «rechaza una cuenta de productor / una dirección ajena / un horario que no existe…» (base de datos), «un
productor no compra y sin sesión no hay pedidos» (modo ejemplo), «productores y administradores no compran» (menú).

## RN6. Solo se muestra lo validado

El público solo ve fincas **validadas** y sus productos **publicados**. Una finca nueva queda **pendiente** y solo la ve
su dueño. Un producto de una finca sin validar no se puede comprar, aunque alguien conozca su id.

Pruebas: «el público solo ve fincas validadas y sus productos», «la finca nueva queda pendiente y solo la ve su dueño»,
«rechaza un producto de una finca sin validar…» (base de datos).

## RN7. Un rechazo siempre lleva motivo

Un pedido rechazado debe tener un motivo de 3 a 300 caracteres, y solo los rechazados llevan motivo. Lo garantiza una
restricción `check` de la tabla `pedidos`. Se usará en el panel del productor (fase 5).

Prueba: «no se cancela un pedido en preparación, y un rechazo siempre lleva motivo».
