## Problema

<!-- ¿Qué pasaba o qué faltaba? ¿A quién afecta? Enlaza el issue si existe. -->

## Cambios

<!-- Qué se hizo, en viñetas. Menciona archivos o módulos clave. -->

-

## Cómo comprobarlo

<!-- Pasos que otra persona puede seguir en su equipo. Incluye qué debería ver. -->

1. `npm ci && npm test`
2.

## Qué revisar con cuidado

<!-- Decisiones discutibles, riesgos, partes donde no estás seguro. -->

-

## Lista

- [ ] `npm run typecheck && npm run lint && npm test` pasan en local
- [ ] Las reglas de negocio nuevas o cambiadas tienen pruebas (válido, inválido y límite)
- [ ] La documentación está al día (README o `docs/`)
- [ ] No hay secretos ni datos personales en el código, los registros o las capturas
- [ ] Si hay migración nueva: está en `supabase/migrations` con fecha nueva y no edita una existente
