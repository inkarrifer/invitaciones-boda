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
