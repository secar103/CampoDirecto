# PR 3 · Documentación de entrega y proceso de colaboración

**Rama:** `docs/entrega-final` → `main` en el fork `secar103/CampoDirecto`. Empezó apilado sobre el PR #1 del fork;
tras fusionarlo, la base pasó a `main`.

## Problema

El README explicaba cómo instalar, pero no el propósito, los usuarios, el recorrido, la arquitectura, las reglas, los
riesgos ni el proceso de CI/CD. Tampoco había reglas de trabajo en equipo ni una guía para la sustentación.

## Cambios

- `README.md`: reescrito para describir el proyecto: problema, propuesta, usuarios, cómo funciona una compra, reglas,
  cómo está construido, decisiones del equipo, calidad, avance y equipo.
- `docs/instalacion.md`: los pasos técnicos que antes estaban en el README (modo de ejemplo, Supabase, configuración,
  Docker, comandos y estructura del código). Además corrige el paso de Supabase, que no mencionaba la migración de
  pedidos.
- `docs/arquitectura.md`: responsabilidades, dependencias, 5 riesgos, el riesgo priorizado (R1) y las decisiones D1–D3
  con beneficios y limitaciones.
- `docs/reglas-de-negocio.md`: RN1–RN7, con casos válidos, inválidos y límite, y la prueba que cubre cada uno.
- `docs/pruebas.md`: estrategia, riesgos cubiertos y demostración de una prueba fallida con salida real.
- `docs/observabilidad.md`: indicadores, eventos, qué no se registra y un escenario de fallo reproducido e investigado.
- `docs/entrega-continua.md`: flujo con pasos automáticos y humanos, artefactos, configuración de GitHub y cómo volver
  atrás.
- `docs/sustentacion.md`: guion para la demostración.
- `CONTRIBUTING.md` y `.github/pull_request_template.md`.
- `docs/evidencias/`: capturas reales del flujo de compra y de `/estado` con la API caída.

## Cómo comprobarlo

1. Leer el README de principio a fin y seguir «Probarlo»; luego `docs/instalacion.md` en un equipo limpio.
2. Verificar que cada prueba citada en `docs/reglas-de-negocio.md` existe (`npx vitest run -t "solo se cancela"`).
3. Seguir `docs/sustentacion.md` como ensayo.

## Qué revisar con cuidado

- Que lo escrito coincida con lo que el equipo decidió (riesgos, prioridad, decisiones).
- Los nombres reales confirmados están en la tabla de equipo del README. Los roles de presentación en
  `docs/sustentacion.md` quedan por asignar; no se atribuyen responsabilidades sin confirmación.
- El README y `docs/pruebas.md` registran las 137 pruebas. La documentación de CI distingue la evidencia del fork de
  los controles que no están habilitados en el repositorio oficial.
