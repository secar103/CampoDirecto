# Integración y entrega continua

## Estado actual

Al 13 de diciembre de 2026 el flujo se verificó en el fork `secar103/CampoDirecto`, no en el repositorio oficial
[`Walterlozano/CampoDirecto`](https://github.com/Walterlozano/CampoDirecto): allí GitHub Actions no está habilitado y el
equipo no tiene acceso de administrador, así que el PR #2 oficial no tiene checks y la protección de `main` y el entorno
`produccion` no pueden configurarse.

| Qué se verificó en el fork | Resultado |
|---|---|
| CI en un PR | Verde (tipos, lint, 137 pruebas, build, imagen Docker y prueba de humo). La primera ejecución falló en la prueba de humo y destapó que `/productos` respondía 403 en nginx; se corrigió en `3e458c1`. |
| CI en `main` tras un merge | Verde; los artefactos llevan el SHA real del commit de `main` (`45ac61e`). |
| Falla demostrada | `demo/prueba-fallida` (PR borrador «NO FUSIONAR»): falla `solo se cancela lo recibido`, el job Docker se omite y solo se publica el reporte de pruebas. |
| CD con la etiqueta `v0.1.0` | Verde: CI, imagen en GHCR, [Release](https://github.com/secar103/CampoDirecto/releases/tag/v0.1.0) con `campodirecto-web-v0.1.0.zip` y despliegue (sin webhook: avisa que se hace a mano). |
| Protección de `main` | Activa en el fork: 1 aprobación y los dos checks. Un PR sin revisión queda `BLOCKED`. |
| Entorno `produccion` | Con revisores obligatorios en el fork. Se añadieron después de la ejecución de `v0.1.0`, así que la espera de aprobación aún no se ha ejercido. |

El flujo descrito abajo es el previsto por los workflows. En el repositorio oficial esos controles no están activos.

## Flujo completo

```
 rama feature/… ─► Pull Request ─► CI ─► revisión ─► merge a main ─► CI ─► etiqueta vX.Y.Z ─► CD ─► aprobación ─► despliegue ─► verificación
   (persona)        (persona)    (auto)  (persona)    (persona)     (auto)    (persona)       (auto)   (persona)      (auto)         (auto)
```

| Paso | Quién | Qué pasa | Control de calidad |
|---|---|---|---|
| 1. Rama y commits | Persona | Trabaja en `feature/…`, `fix/…`, `docs/…` o `ci/…` ([CONTRIBUTING.md](../CONTRIBUTING.md)) | `npm run lint && npm test` antes de subir |
| 2. Pull Request | Persona | Llena la plantilla: problema, cambios, cómo comprobar, qué revisar | — |
| 3. CI en el PR | **Automático, si Actions está habilitado** | `ci.yml`: tipos, oxlint, pruebas, build, imagen Docker y prueba de humo. Verificado en el fork; no corre en el PR #2 oficial | En el fork, un fallo deja el PR en rojo; en el repositorio oficial no hay checks |
| 4. Revisión | **Persona** (otro integrante) | Lee el código, prueba siguiendo «Cómo comprobarlo», aprueba o pide cambios | La exigencia de una aprobación depende de una regla de protección activa; no está activa en el repositorio oficial |
| 5. Merge a `main` | Persona | Se recomienda esperar CI verde y revisión | No está bloqueado por protección de rama en el repositorio oficial |
| 6. CI en `main` | **Automático, si Actions está habilitado** | Mismo `ci.yml`; genera artefactos identificados por el SHA de la ejecución | Verificado en el fork: el run de `main` generó artefactos con el SHA del commit |
| 7. Decidir entregar | **Persona** | Crea la etiqueta: `git tag v0.5.0 && git push origin v0.5.0` | Revisa que `main` esté en verde |
| 8. CD | **Automático** | `cd.yml`: vuelve a correr CI completo, publica la imagen en GHCR (`:v0.5.0` y `:<sha>`) y crea el Release con `campodirecto-web-v0.5.0.zip` | Si CI falla, no se publica nada |
| 9. Migraciones | **Persona** | Si la versión trae archivos nuevos en `supabase/migrations`, aplicarlos en el proyecto de producción (SQL Editor, en orden) **antes** de aprobar | Riesgo R3 |
| 10. Aprobar despliegue | **Persona**, si se configura el entorno | El job `desplegar` solo espera aprobación si `produccion` tiene Required reviewers | Configurado en el fork (aún sin ejercer la espera); no configurado en el repositorio oficial |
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

## Configuración prevista en GitHub

Para activar las barreras que describe este flujo, una persona administradora del repositorio oficial debe habilitar
Actions y configurar estos ajustes. El equipo no tiene permisos de administrador, así que ninguno de los dos controles
de abajo está activo en `Walterlozano/CampoDirecto`:

1. **Protección de `main`** (Settings → Branches → Add rule). Activa en el fork; pendiente en el oficial:
   - Require a pull request before merging, con 1 aprobación.
   - Require status checks to pass: `Tipos, lint, pruebas y build` y `Imagen Docker y prueba de humo`.
   - Do not allow bypassing the above settings.
2. **Entorno `produccion`** (Settings → Environments): añadir Required reviewers para exigir la decisión humana del
   paso 10. Configurado en el fork; no en el repositorio oficial.
3. **Variables** (Settings → Secrets and variables → Actions → Variables), necesarias para una entrega real:
   - `SUPABASE_URL`: URL del proyecto.
   - `SUPABASE_PUBLISHABLE_KEY`: clave publicable.
   - `URL_PRODUCCION`: dónde queda la app, sin `/` final.
4. **Secreto** (opcional): `DEPLOY_HOOK_URL`, el webhook de despliegue del servidor elegido (Render, Railway, un VPS con
   un script…). Sin él, el job avisa que el despliegue se hace a mano.
5. **Permisos de Actions** (Settings → Actions → General): «Read and write permissions» no hace falta; cada workflow
   pide solo los permisos que usa (`packages: write` para la imagen y `contents: write` para el Release).

La configuración de variables y secreto de producción tampoco se ha validado en el repositorio oficial. La clave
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
