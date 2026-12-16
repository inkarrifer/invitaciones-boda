# Invitaciones Boda

Plataforma de invitaciones digitales de boda con confirmación de asistencia (RSVP), pensada en dos fases sobre una misma arquitectura (`Nest.js` + `Postgres/Prisma` + Frontend Web):

- **Fase 1 — Boda Civil (25 de enero):** Landing de invitación íntima, formulario breve de confirmación, almacenamiento en Postgres + espejo automático en Google Sheets y confirmación final por WhatsApp (`wa.me`) del lado del invitado.
- **Fase 2 — Boda Religiosa (marzo / abril):** Enlaces personalizados por invitado/familia con control de cupos, generación de pase QR único, check-in en puerta y notificaciones automatizadas.

## Estructura planificada (monorepo `pnpm`)

- `apps/api` — Backend en Nest.js + Prisma + Postgres
- `apps/web` — Frontend de invitación y panel/check-in
- `packages/` — Tipos y utilidades compartidas
- `docs/` — Documentación y decisiones de arquitectura
