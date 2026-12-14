# Informe — Panel v81 / Worker v82: dock web solo en escritorio

Fecha: 2026-12-14 · Panel `v81` · Worker `v82` · App `5.18`

## Problema

En la app móvil aparecía el dock web de 5 acciones además de la barra nativa. Ocurría sobre todo al iniciar sesión: el panel volvía a `/` sin `?app=1` y no se marcaba como modo app.

## Solución

- El panel detecta el modo app por dos vías:
  1. `?app=1` en la URL.
  2. Presencia del puente Android `window.PanelAndroid` (aunque la URL pierda el parámetro tras el login).
- Si es app, se añade `body.app` y el dock web se oculta.
- Además, el dock se oculta por CSS en anchos de móvil (`max-width:720px`), para que no aparezca en navegador móvil.
- El padding inferior del dock se anula en móvil.
- En escritorio (>720 px) el dock sigue visible con Panel/Historial/Ajustes/Refrescar/Subir.
- La barra nativa de la app no se toca: sigue siendo la única en móvil.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v83","db":true,"fcm":true}`.

## Prueba

1. En la app móvil, entra al panel: solo debe verse la barra nativa, no el dock web.
2. Cierra e inicia sesión: el dock web no debe aparecer.
3. En escritorio, recarga: el dock web debe seguir.
4. En navegador móvil: sin dock.
