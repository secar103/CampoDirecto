# Cómo trabajamos

Este repositorio (`secar103/CampoDirecto`) es el de entrega del proyecto. Nació como fork de
[`Walterlozano/CampoDirecto`](https://github.com/Walterlozano/CampoDirecto), donde se desarrolló el producto y se
fusionó el PR 1; las reglas de abajo aplican aquí, donde sí hay CI y protección de `main`.

## Ramas

- `main` siempre funciona: solo se cambia con un Pull Request aprobado y con CI en verde. La protección de rama lo
  exige: 1 aprobación y los checks `Tipos, lint, pruebas y build` e `Imagen Docker y prueba de humo`.
- Una rama por cambio, creada desde `main` actualizado:

  | Prefijo | Para |
  |---|---|
  | `feature/` | Funcionalidad nueva (`feature/panel-productor`) |
  | `fix/` | Corrección (`fix/fecha-entrega-domingo`) |
  | `docs/` | Solo documentación |
  | `ci/` | Workflows, Docker, configuración |
  | `demo/` | Ramas de demostración que **no se fusionan** |

```bash
git switch main && git pull
git switch -c feature/nombre-corto
```

## Commits

Mensajes en español, en presente, con un prefijo de tipo:

```
feat(pedidos): el productor puede rechazar un pedido con motivo
fix(carrito): no permite cantidades con decimales
docs: guía de sustentación
test(pedidos): casos límite de la fecha de entrega
ci: prueba de humo del contenedor
```

La primera línea dice **qué** cambia, en menos de 72 caracteres. El cuerpo, si hace falta, dice **por qué**. Un commit
hace una sola cosa y deja las pruebas en verde.

Antes de subir:

```bash
npm run typecheck && npm run lint && npm test
```

## Pull Requests

1. `git push -u origin feature/nombre-corto` y abrir el PR hacia `main`. Si el PR depende de otro que aún no se
   fusionó, se abre hacia la rama del otro y se cambia la base a `main` cuando ese se fusione.
2. Llenar la plantilla completa: **problema**, **cambios**, **cómo comprobarlo** y **qué revisar con cuidado**.
3. Pedir revisión a otro integrante. Quien escribió el código no aprueba su propio PR.
4. Esperar a que CI quede en verde. Si falla, se arregla en la misma rama.
5. Se fusiona con **Create a merge commit** y después se borra la rama. No usar «Squash and merge» ni «Rebase and
   merge»: los PR apilados comparten commits, y el merge commit conserva el historial y la relación entre las ramas.

## Revisar un PR

Quien revisa:

- Lee el problema y comprueba que los cambios lo resuelven, sin cambios ajenos.
- Sigue los pasos de «Cómo comprobarlo» en su equipo.
- Mira las pruebas: ¿cubren el caso válido, el inválido y el límite?
- Revisa lo marcado en «Qué revisar con cuidado».
- Comenta con sugerencias concretas. Usa «Request changes» si algo bloquea y «Approve» cuando está listo.

## Reglas que no se rompen

- Nada de secretos en el repositorio: `.env` y `.env.local` están en `.gitignore`. En `VITE_*` solo va la clave
  **publicable**.
- Los precios, el inventario y los estados de los pedidos se validan en la base de datos (decisión D1 en
  [docs/arquitectura.md](docs/arquitectura.md)).
- Una migración ya aplicada no se edita: se agrega una nueva.
- Toda regla de negocio nueva lleva pruebas y se documenta en
  [docs/reglas-de-negocio.md](docs/reglas-de-negocio.md).
