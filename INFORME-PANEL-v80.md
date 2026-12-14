# Informe — Panel v80 / Worker v81: login con texto centrado y sin pie

Fecha: 2026-12-14 · Panel `v80` · Worker `v81` · App sin cambios (`5.18`)

## Cambios

- El texto **“Estadísticas privadas de tu portafolio de Arte - Edgar Fernández.”**:
  - Ahora es más pequeño.
  - Está centrado.
  - Se fuerza a una sola línea con `white-space: nowrap` y tamaño fluido `clamp(.5rem, 2.45vw, .66rem)`.
- Eliminado el pie:
  “Acceso privado · Volver al portafolio”.
- El login queda con el texto + la tarjeta del formulario.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v81","db":true,"fcm":true}`.
- `/login` ya no contiene “Acceso privado” ni “Volver al portafolio”.

## Prueba

1. Abre el login (recarga forzada).
2. El texto debe verse en una sola línea, centrado y pequeño.
3. No debe aparecer el pie con “Volver al portafolio”.
4. Revisa en móvil y escritorio, tema claro/oscuro.
