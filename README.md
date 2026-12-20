# Invitaciones Boda

Plataforma de invitaciones digitales de boda con confirmación de asistencia (RSVP) y panel administrativo dinámico, pensada en dos fases sobre una misma arquitectura (`React + Vite + Tailwind v4` + `Nest.js` + `Postgres/Prisma`):

- **Fase 1 — Boda Civil (25 de enero):** Invitación web con sobre interactivo, ornamentos florales, galería de fotos y textos editables desde `/admin` (con gestión de usuarios y almacenamiento configurable `local`/VPS o `Cloudflare R2`), almacenamiento en Postgres + espejo automático a Google Sheets y confirmación final por WhatsApp (`wa.me`).
- **Fase 1.5 — Familia, Testigos y Mesa de Regalos (Civil y Religiosa):** Padres, testigos y padrinos dinámicos (`EventHonoree`), selector multi-evento en `/admin`, mesa de regalos compartida (`GiftRegistry`) con aportes parciales configurables, *Lluvia de sobres*, **Yape / Plin / Transferencia** (comprobantes privados) y **Mercado Pago Checkout Pro** (preparado para futura opción Checkout Bricks).
- **Fase 2 — Boda Religiosa (marzo / abril):** Enlaces personalizados por invitado/familia con control de cupos, generación de pase QR único, asignación de mesas, check-in en puerta y notificaciones automatizadas.

## Documentación del proyecto

- [01-ARQUITECTURA.md](docs/01-ARQUITECTURA.md) — Stack, almacenamiento versátil, auth/usuarios y flujo de datos
- [02-SCHEMA-PRISMA.prisma](docs/02-SCHEMA-PRISMA.prisma) — Modelo de base de datos para Fase 1 y Fase 2
- [03-PLAN-FASES-Y-SLICES.md](docs/03-PLAN-FASES-Y-SLICES.md) — Planificación paso a paso por slices verticales
- [04-VISTAS-Y-DISENO.md](docs/04-VISTAS-Y-DISENO.md) — Documentación de las 3 propuestas visuales (Opciones A, B y C) y fondos animados
- [05-DESPLIEGUE-COOLIFY-GHCR.md](docs/05-DESPLIEGUE-COOLIFY-GHCR.md) — Guía paso a paso para CI/CD con GHCR y Coolify en VPS

## Estructura del monorepo (`pnpm`)

- `apps/api` — Backend en Nest.js + Prisma + Auth JWT + Storage (`local` / `r2`)
- `apps/web` — Frontend en React 19 + Vite 6 + Tailwind CSS v4 + Framer Motion
- `docs/` — Documentación y decisiones de arquitectura
