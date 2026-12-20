# Vistas y Diseños de la Invitación (`apps/web`)

La invitación pública (`/`) soporta **3 propuestas visuales completas** sobre una misma base de datos y API. El diseño activo se elige desde `/admin` (`themePreset` en `Event`) y también puede previsualizarse en vivo con el parámetro `?theme=` sin modificar la configuración guardada.

---

## Resumen de Opciones

| Opción | `themePreset` | Previsualización URL | Estética y Fondo Animado |
| :--- | :--- | :--- | :--- |
| **Opción A** | `champagne` (defecto), `olive`, `blush` | `/?theme=champagne` | Marfil/lino cálido (`#F2ECE1`), tarjetas blancas con borde `#DFD5C5`, ilustraciones botánicas *fine-line* y **pétalos/hojas flotantes** (`BotanicalAmbientBackground variant="botanical"`). |
| **Opción B** | `midnight-gold` | `/?theme=midnight-gold` | Nocturno elegante (`#090D16` / `#0F1624`), acentos dorado metálico (`#D4AF37`), monograma circular, esquinas enmarcadas y **cúmulo de estrellas sutiles** (`StarfieldBackground`). |
| **Opción C** | `royal-blue` | `/?theme=royal-blue` | Editorial asimétrico amplio (`max-w-5xl`) en **Azul Prusia (`#1E466E`), Dorado Arena (`#C7A972`), Crema (`#EFECE6`) y Blanco (`#FFFFFF`)** con **destellos dorados y pétalos azul prusia** (`BotanicalAmbientBackground variant="royal"`). |

---

## Detalle Técnico por Opción

### 1. Ritual de Apertura Común (`EnvelopeIntro.tsx`)
Todas las opciones comparten un **sobre interactivo 3D** con sello de lacre que se abre al hacer clic y revela la invitación con `AnimatePresence`:
- `variant="light"` (Opción A): sobre marfil/arena con sello champagne y flores *fine-line*.
- `variant="dark"` (Opción B): sobre azul medianoche con bordes y sello dorado sobre estrellas.
- `variant="royal"` (Opción C): sobre azul prusia (`#1E466E`) con tarjeta crema (`#FAF8F4`) y sello dorado arena sobre fondo crema.

### 2. Opción A — Clásica Botánica (`champagne` / `olive` / `blush`)
- **Componentes:** `HeroSection.tsx`, `Countdown.tsx`, `EventDetails.tsx`, `GallerySection.tsx`, `RsvpSection.tsx`, `FloralOrnament.tsx`.
- **Ancho desktop:** Tarjetas de `max-w-2xl` (y `max-w-3xl` con grilla de 3 columnas para galería) y detalles en 2 columnas (`md:grid-cols-2`).
- **Fondo animado:** `BotanicalAmbientBackground` (`variant="botanical"`) con pétalos, hojas con nervadura y destellos cálidos con balanceo suave.

### 3. Opción B — Nocturno Dorado (`midnight-gold`)
- **Componente:** `MidnightInvitation.tsx`.
- **Ancho desktop:** `max-w-3xl` y grilla de 3 columnas para galería.
- **Elementos clave:** Monograma automático con iniciales de `coupleNames`, título con degradado dorado, bloque Fecha/Lugar en 2 columnas, botones de **Google Maps**, **Copiar Dirección** y **Agendar (.ics)**, más formulario oscuro dorado sin siglas `RSVP`.
- **Fondo animado:** `StarfieldBackground.tsx` (cúmulo de ~55–110 estrellas doradas y marfil titilando suavemente en `<canvas>`).

### 4. Opción C — Editorial Azul Real & Dorado (`royal-blue`)
- **Componente:** `RoyalBlueInvitation.tsx`.
- **Ancho desktop:** `max-w-5xl` con diseño editorial asimétrico:
  - **Portada Split (12 cols):** columna izquierda en azul prusia (`#1E466E`) con foto de portada o emblema con fecha, y columna derecha blanca con bienvenida, cuenta regresiva integrada y botones de acción.
  - **Banda de detalles** en azul prusia (3 columnas: Fecha/Hora, Lugar con botones de mapa/copiar y Vestimenta).
  - **Historia / Regalos / Galería** en tarjetas limpias y grilla de 3 columnas.
  - **Confirmación de asistencia** en 2 columnas (resumen a la izquierda, formulario a la derecha y botón `wa.me` tras confirmar).
- **Fondo animado:** `BotanicalAmbientBackground` (`variant="royal"`) con destellos de 4 puntas dorados y pétalos azul prusia flotando sobre `#EFECE6`.

---

## Secciones Compartidas — Fase 1.5 (Opciones A, B y C)

Para mantener una sola fuente de lógica y respetar cada estética, los nuevos módulos de Fase 1.5 usan componentes compartidos con `variant="light" | "midnight" | "royal"`:

### 1. Familia, Testigos y Padrinos (`FamilySection.tsx`)
- Ubicada después de la portada / cuenta regresiva (antes de los detalles del día).
- Muestra **"Con la bendición de nuestros padres"** en 2 columnas (`Padres de la novia` | `Padres del novio`) y debajo **Testigos** (y **Padrinos** con etiqueta personalizada si existen).
- Si un grupo no tiene registros, se oculta automáticamente.

### 2. Mesa de Regalos (`GiftRegistrySection.tsx`) — Slice 6B/6C
- Filtros por categoría (*Todos*, *Luna de miel*, *Hogar*, *Experiencias*, *Lluvia de sobres*) para evitar listas extensas en móvil.
- Cada tarjeta muestra foto, título, precio (o *Aporte libre*), barra de progreso basada solo en aportes `APPROVED` y estado (*Disponible*, *En verificación / Reservado* o *¡Meta alcanzada!*).
- **Modal / Bottom-sheet de abono** (optimizado para móvil desde WhatsApp):
  - Los números de Yape/Plin/cuentas bancarias y QR se revelan **solo al abrir el modal** (no expuestos en HTML público).
  - Botones de **Copiar número / CCI en 1 toque** y **Descargar QR** a la galería del celular.
  - Selector de método: **Yape / Plin**, **Transferencia (PEN / USD)** y **Tarjeta (Mercado Pago Checkout Pro; extensible a Checkout Bricks)**.
  - Subida opcional de comprobante/nº de operación y pantalla final con botón `wa.me` prellenado.

### 3. Foto del Lugar y Música de Fondo (`MusicPlayer.tsx`) — Slice 6E
- Si `venueImageUrl` está definida, se muestra enmarcada dentro del bloque de detalles del lugar en las 3 opciones.
- Si `backgroundMusicUrl` está definida, el reproductor flotante discreto se monta a nivel de `InvitationPage` (no se corta al abrir el sobre), inicia automáticamente con el clic que abre la carta y permite pausar/reanudar en cualquier momento.
