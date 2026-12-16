# Arquitectura del Proyecto — Invitaciones Boda

## 1. Visión General

Plataforma web de invitaciones digitales de boda con confirmación de asistencia (RSVP) y panel de administración dinámico, diseñada en **dos fases** sobre una misma base de código y base de datos:

- **Fase 1 — Boda Civil (25 de enero):** Invitación web íntima y estética con **dos estilos seleccionables** (Opción A marfil/botánica con sobre interactivo y Opción B nocturno dorado con fondo estelar animado), formulario breve de confirmación, registro en PostgreSQL, espejo automático a Google Sheets, notificación por email, botón final `wa.me` prellenado del lado del invitado y **panel `/admin`** con gestión de usuarios, edición del evento y galería de fotos.
- **Fase 2 — Boda Religiosa (marzo / abril):** Enlaces personalizados por invitado/familia con control de cupos, generación de pase QR único (PNG/PDF), asignación de mesas y check-in en puerta con cámara e ingreso parcial.

---

## 2. Stack Tecnológico

| Capa | Tecnología | Motivo |
| :--- | :--- | :--- |
| **Monorepo** | `pnpm` workspaces | Mismo estándar que `saas-erp` y `saas-catalog-sync`. |
| **Frontend (`apps/web`)** | `React 19` + `Vite 6` + `Tailwind CSS v4` + `Framer Motion` + `react-router-dom` | Rápido de desarrollar, estático en producción (0 MB extra de RAM en Node), animaciones fluidas y rutas `/` + `/admin`. |
| **Backend (`apps/api`)** | `Nest.js 11` + `Prisma ORM 6` + `JWT` + `bcryptjs` | Tipado estricto, modular, autenticación con roles y reutilizable para Fase 2 sin `n8n`. |
| **Base de Datos** | `PostgreSQL` | Fuente de verdad única para usuarios, eventos, fotos, RSVP y check-in. |
| **Almacenamiento de Fotos** | `StorageService` adaptable (`STORAGE_DRIVER=local \| r2`) | **Por defecto local en VPS (`uploads/`)** con volumen persistente Docker; conmutable a **Cloudflare R2 (S3)** por variables de entorno sin cambiar código de negocio. |
| **Integraciones Fase 1** | Google Sheets API (`@googleapis/sheets`) + SMTP (`nodemailer`) + `wa.me` | Espejo inmediato en Sheets + respaldo en el panel `/admin`. |
| **Despliegue** | Docker Compose en VPS (2 vCPU, 8 GB RAM, 100 GB SSD) | Aislado de otros proyectos, proxy inverso con SSL. |

---

## 3. Estructura del Monorepo

```text
invitaciones-boda/
├── apps/
│   ├── api/                 # Backend Nest.js + Prisma + Auth + Storage
│   └── web/                 # Frontend React + Vite + Tailwind v4 (/ y /admin)
├── docs/                    # Arquitectura, esquema Prisma y plan de slices
├── packages/                # Tipos/DTOs compartidos (si aplica)
├── uploads/                 # Almacenamiento local de fotos (cuando STORAGE_DRIVER=local)
├── pnpm-workspace.yaml
└── README.md
```

---

## 4. Almacenamiento Versátil de Imágenes (`StorageService`)

El módulo `StorageModule` expone una interfaz única (`uploadImage`, `deleteImage`) con dos drivers seleccionables mediante `STORAGE_DRIVER`:

1. **`local` (por defecto):** Guarda archivos optimizados/validados en disco (`UPLOAD_DIR=./uploads`) y los sirve bajo `/uploads/...`. En producción con Docker se monta un volumen persistente.
2. **`r2` (Cloudflare R2 / S3 compatible):** Sube archivos vía `@aws-sdk/client-s3` al bucket configurado y guarda la URL pública (`R2_PUBLIC_URL`) en base de datos.

---

## 5. Autenticación y Panel de Usuarios (`/admin`)

- **Modelo `User`:** Soporta roles `ADMIN` (control total + creación/edición de usuarios) y `COUPLE` (gestión de eventos, fotos y confirmaciones).
- **Seguridad:** Contraseñas hasheadas con `bcryptjs` y sesiones mediante `JWT` (`@nestjs/jwt`).
- **Bootstrap:** `seed.ts` crea el usuario `ADMIN` inicial si no existe (usando `ADMIN_EMAIL` y `ADMIN_PASSWORD` o valores por defecto de desarrollo).

---

## 6. Flujo de Confirmación — Fase 1 (Boda Civil)

```text
Invitado abre link (WhatsApp)
        │
        ▼
Sobre interactivo 3D (clic en sello) ──► Invitación (Hero + Fotos + Detalles + Mapa)
        │
        ▼
Llena formulario breve y pulsa "Confirmar asistencia"
        │
        ▼
POST /api/events/:slug/rsvp (Nest.js)
        ├──► Guarda en PostgreSQL (RsvpResponse) [síncrono]
        ├──► Responde 201 al front con URL wa.me prellenada
        └──► En segundo plano (no bloqueante):
                ├──► Agrega fila en Google Sheets (sheetSynced = true)
                └──► Envía email de aviso a los novios
        │
        ▼
Pantalla de éxito en Web:
"¡Confirmación registrada!" + Botón "Avisar por WhatsApp a los novios"
```
