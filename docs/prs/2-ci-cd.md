# PR 2 · CI/CD con GitHub Actions

**Rama:** `ci/github-actions` → `main` en el fork `secar103/CampoDirecto` ([PR #1](https://github.com/secar103/CampoDirecto/pull/1)).
El PR #2 equivalente del repositorio oficial sigue abierto y no tiene checks.

## Problema

Nada comprobaba automáticamente que un cambio compila, pasa las pruebas y produce algo desplegable. Tampoco había un
artefacto que dijera de qué commit salió ni un camino definido para entregar una versión.

## Cambios

- `.github/workflows/ci.yml`, que corre en push a `main`, en cada PR y a mano:
  - Job `calidad`: Node 24 con caché, `npm ci`, tipos, oxlint, pruebas (reporte JUnit y anotaciones en el PR) y build
    con `VITE_VERSION=<sha>`.
  - Artefactos `campodirecto-web-<sha>` y `reporte-pruebas-<sha>`.
  - Job `docker`: valida `compose.yaml` con secretos de prueba, construye la imagen y hace una prueba de humo
    (`/salud`, `/version.json` con el sha, ruta de la SPA y 404 de assets). Guarda la imagen como
    `campodirecto-imagen-<sha>`.
- `.github/workflows/cd.yml`, que corre con una etiqueta `vX.Y.Z`:
  - Reutiliza CI, publica la imagen en GHCR y crea el Release con el zip de `dist`.
  - Espera la aprobación del entorno `produccion`, despliega (webhook opcional) y verifica `/salud` y la versión.
- `reportes/` en `.gitignore`.

## Cómo comprobarlo

1. La [ejecución exitosa del fork](https://github.com/secar103/CampoDirecto/actions/runs/49065877397) muestra en verde
   «Tipos, lint, pruebas y build» e «Imagen Docker y prueba de humo».
2. Se publicaron `campodirecto-web-d4edaa7f313bb7c378a4249be2fe03b68d64f852`,
   `reporte-pruebas-d4edaa7f313bb7c378a4249be2fe03b68d64f852` y
   `campodirecto-imagen-d4edaa7f313bb7c378a4249be2fe03b68d64f852`. `version.json` contiene ese mismo SHA.
3. En `pull_request`, `github.sha` es el SHA del merge temporal que CI probó (`d4edaa…`), no el SHA de la rama
   (`3e458c…`). Para identificar el cambio de la rama, usar `github.event.pull_request.head.sha`; conservar `github.sha`
   también permite identificar el resultado integrado que se validó.
4. La [ejecución de demostración fallida](https://github.com/secar103/CampoDirecto/actions/runs/49065995408) falla
   en pruebas; se omiten build y Docker y solo se publica `reporte-pruebas-3a7ea04a3c6cb2215a697da8dedaa34e635cab84`.
   No se publica el artefacto web ni la imagen.

## Qué revisar con cuidado

- El cambio de nginx `3e458c1` quita `$uri/` de `try_files`: `/productos` coincidía con el directorio de fotos y nginx
  respondía 403. El smoke test pasa después de la corrección.
- `ci.yml` y `cd.yml` se probaron en GitHub (en el fork): `cd.yml` con la etiqueta `v0.1.0` publicó imagen y Release.
- Las versiones de las acciones (`checkout@v5`, `setup-node@v5`, `upload-artifact@v4`, `docker/*`).
- El repositorio oficial no tiene Actions habilitado y el equipo no tiene acceso de administrador. La protección de
  `main` y el entorno `produccion` con revisores obligatorios no están configurados allí. Ver
  [docs/entrega-continua.md](../entrega-continua.md).
