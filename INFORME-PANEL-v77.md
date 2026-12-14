# Informe — Panel v77 / Worker v78: sin header en escritorio

Fecha: 2026-12-14 · Panel `v77` · Worker `v78` · App sin cambios (`5.16`)

## Cambio

- El header del panel (eyebrow “Tráfico web”, nombre “Edgar Fernández - Portafolio” y meta de actualización) se oculta **también en escritorio**.
- Antes solo se ocultaba en modo app (`?app=1`); ahora `.bar` se oculta siempre.
- El panel empieza directamente en la barra glass de tiempos + pestañas.
- Se mantiene la información de actualización en el pie del panel.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v78","db":true,"fcm":true}`.

## Prueba

1. Recarga el panel en escritorio con Ctrl+F5.
2. No debe aparecer el header con “Tráfico web” ni el nombre.
3. La primera barra visible debe ser tiempos + pestañas.
4. En móvil/app debe verse igual: sin header.
