# Informe — v5.16: acciones deshabilitadas y barra sin borde

Fecha: 2026-12-13 · App `versionCode 48` · `versionName 5.16`

## Cambios

- **Refrescar** y **Subir** quedan deshabilitados en **Historial** y **Ajustes**:
  - Solo están activos cuando la pantalla actual es **Panel**.
  - En Historial/Ajustes se ven atenuados (alpha 0.35), en gris y sin acción al tocar.
  - Su descripción accesible indica “no disponible”.
- Se quitó el **borde** de la barra glass:
  - Se mantiene el gradiente translúcido y la sombra.
  - Ya no hay línea blanca/clara alrededor.
- Los 5 ítems siguen con icono + nombre; el activo en acento.

## Verificación

- CI `build`: success.
- Release `v5.16`: pública, no draft.
- APK: `48 / 5.16`.

## Prueba

1. En Panel: Refrescar y Subir deben estar activos y funcionar.
2. Entra a Historial: ambos deben verse atenuados y no responder.
3. Entra a Ajustes: igual, atenuados y sin acción.
4. La barra ya no debe mostrar borde; solo el fondo glass y su sombra.
5. Revisa tema claro y oscuro.
