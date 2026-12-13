# Integración y entrega continua

## Estado actual

Este repositorio (`secar103/CampoDirecto`) es el de entrega. Nació como fork de [`Walterlozano/CampoDirecto`](https://github.com/Walterlozano/CampoDirecto), donde se desarrolló el producto
y se fusionó el PR 1 de observabilidad. En el original no se pudo habilitar GitHub Actions por falta de permisos de
administrador, así que el trabajo de CI/CD continuó aquí. Al 13 de diciembre de 2026 está verificado:

| Qué | Resultado |
|---|---|
| CI en un PR | Verde (tipos, lint, 137 pruebas, build, imagen Docker y prueba de humo). La primera ejecución falló en la prueba de humo y destapó que `/productos` respondía 403 en nginx; se corrigió en `3e458c1`. |
| CI en `main` tras un merge | Verde; los artefactos llevan el SHA real del commit de `main` (`45ac61e`). |
| Falla demostrada | `demo/prueba-fallida` (PR borrador «NO FUSIONAR»): falla `solo se cancela lo recibido`, el job Docker se omite y solo se publica el reporte de pruebas. |
| Stack completo de `compose` | Verde con los arreglos del PR #4 (antes `api` no arrancaba). Desde el PR #6 lo comprueba el job «Stack completo (compose)» en cada PR y push a `main`: `api` rechaza sin clave y con clave devuelve datos del seed. No es un check obligatorio de la protección. |
| CD con la etiqueta `v0.1.0` | Verde: CI, imagen en GHCR, [Release](https://github.com/secar103/CampoDirecto/releases/tag/v0.1.0) con `campodirecto-web-v0.1.0.zip` y despliegue (sin webhook: avisa que se hace a mano). |
| Protección de `main` | Activa: 1 aprobación y los dos checks. Un PR sin revisión queda `BLOCKED`. |
| Entorno `produccion` | Con revisores obligatorios. Se añadieron después de `v0.1.0`. Con `v0.1.1` el job «Desplegar en producción» quedó en espera y avanzó solo tras la aprobación de un revisor ([ejecución](https://github.com/secar103/CampoDirecto/actions/runs/49071939595)). Esa aprobación la dio quien etiquetó, porque el entorno no impide que el autor de la etiqueta apruebe; para exigir una segunda persona habría que activar «Prevent self-review». |

## Flujo completo

```
 rama feature/… ─► Pull Request ─► CI ─► revisión ─► merge a main ─► CI ─► etiqueta vX.Y.Z ─► CD ─► aprobación ─► despliegue ─► verificación
   (persona)        (persona)    (auto)  (persona)    (persona)     (auto)    (persona)       (auto)   (persona)      (auto)         (auto)
```

| Paso | Quién | Qué pasa | Control de calidad |
|---|---|---|---|
| 1. Rama y commits | Persona | Trabaja en `feature/…`, `fix/…`, `docs/…` o `ci/…` ([CONTRIBUTING.md](../CONTRIBUTING.md)) | `npm run lint && npm test` antes de subir |
| 2. Pull Request | Persona | Llena la plantilla: problema, cambios, cómo comprobar, qué revisar | — |
| 3. CI en el PR | **Automático** | `ci.yml`: tipos, oxlint, pruebas, build, imagen Docker y prueba de humo. Verificado | Un fallo deja el PR en rojo y la protección impide fusionarlo |
| 4. Revisión | **Persona** (otro integrante) | Lee el código, prueba siguiendo «Cómo comprobarlo», aprueba o pide cambios | La protección de `main` exige 1 aprobación |
| 5. Merge a `main` | Persona | Se recomienda esperar CI verde y revisión | Bloqueado por la protección de rama hasta tener aprobación y checks en verde |
| 6. CI en `main` | **Automático** | Mismo `ci.yml`; genera artefactos identificados por el SHA de la ejecución | Verificado: el run de `main` generó artefactos con el SHA del commit |
| 7. Decidir entregar | **Persona** | Crea la etiqueta: `git tag v0.5.0 && git push origin v0.5.0` | Revisa que `main` esté en verde |
| 8. CD | **Automático** | `cd.yml`: vuelve a correr CI completo, publica la imagen en GHCR (`:v0.5.0` y `:<sha>`) y crea el Release con `campodirecto-web-v0.5.0.zip` | Si CI falla, no se publica nada |
| 9. Migraciones | **Persona** | Si la versión trae archivos nuevos en `supabase/migrations`, aplicarlos en el proyecto de producción (SQL Editor, en orden) **antes** de aprobar | Riesgo R3 |
| 10. Aprobar despliegue | **Persona** | El job `desplegar` solo espera aprobación si `produccion` tiene Required reviewers | Configurado y ejercido con `v0.1.1` |
| 11. Despliegue | **Automático** | Llama a `DEPLOY_HOOK_URL` con la imagen nueva (o avisa que se haga a mano) | — |
| 12. Verificación | **Automático** | Espera a que `URL_PRODUCCION/version.json` tenga el nuevo commit y que `/salud` responda | Si no coincide, el job falla |

## Artefactos identificables

| Artefacto | Dónde | Nombre | Identifica la versión con |
|---|---|---|---|
| Build web (`dist`) | Actions → ejecución → Artifacts | `campodirecto-web-<sha>` | Nombre y `version.json` dentro |
| Reporte de pruebas (JUnit) | Actions → Artifacts | `reporte-pruebas-<sha>` | Nombre |
| Imagen Docker (tar.gz) | Actions → Artifacts (7 días) | `campodirecto-imagen-<sha>` | Nombre y etiqueta `campodirecto/frontend:<sha>` |
| Imagen publicada | GitHub → Packages (GHCR) | `ghcr.io/<dueño>/<repo>/frontend:vX.Y.Z` y `:<sha>` | Etiquetas y `org.opencontainers.image.revision` |
| Release | GitHub → Releases | `vX.Y.Z` con `campodirecto-web-vX.Y.Z.zip` | Etiqueta git y commit en las notas |

Además, la app publicada muestra su versión en `/version.json` y en `/estado`.

## Configuración en GitHub

Ajustes del repositorio (los dos primeros ya están activos):

1. **Protección de `main`** (Settings → Branches): 1 aprobación y los checks `Tipos, lint, pruebas y build` e
   `Imagen Docker y prueba de humo`.
2. **Entorno `produccion`** (Settings → Environments): Required reviewers para exigir la decisión humana del paso 10.
3. **Variables** (Settings → Secrets and variables → Actions → Variables), necesarias para una entrega real:
   - `SUPABASE_URL`: URL del proyecto.
   - `SUPABASE_PUBLISHABLE_KEY`: clave publicable.
   - `URL_PRODUCCION`: dónde queda la app, sin `/` final.
4. **Secreto** (opcional): `DEPLOY_HOOK_URL`, el webhook de despliegue del servidor elegido (Render, Railway, un VPS con
   un script…). Sin él, el job avisa que el despliegue se hace a mano.
5. **Permisos de Actions** (Settings → Actions → General): «Read and write permissions» no hace falta; cada workflow
   pide solo los permisos que usa (`packages: write` para la imagen y `contents: write` para el Release).

Las variables y el secreto de producción no se han configurado: sin ellos la imagen usa los datos de ejemplo y el despliegue se hace a mano. La clave
`service_role` **nunca** se configura en GitHub ni en el frontend.

## Despliegue manual (sin webhook)

En el servidor, con Docker y el `compose.yaml` del proyecto:

```bash
docker pull ghcr.io/<dueño>/<repo>/frontend:v0.5.0
# en compose.yaml, servicio frontend: image: ghcr.io/<dueño>/<repo>/frontend:v0.5.0 (y quitar build:)
docker compose up -d frontend
curl -fsS https://<dominio>/salud && curl -fsS https://<dominio>/version.json
```

## Volver atrás

La imagen anterior sigue en GHCR con su etiqueta. Se despliega `:<versión anterior>` por el mismo camino (webhook o
manual). Si la versión mala incluía una migración, se escribe una migración nueva que la compense: nunca se edita una ya
aplicada.

## Lo que no se automatiza, y por qué

- **Aplicar migraciones en producción**: cambia datos reales y requiere la contraseña de la base de datos, que no debe
  estar en GitHub. Lo hace una persona, que además verifica después.
- **Aprobar el despliegue**: es la decisión de negocio de cuándo sale una versión.
- **Revisar el PR**: CI comprueba que el código funciona; una persona comprueba que hace lo correcto.
