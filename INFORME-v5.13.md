# Informe — v5.13: nombres bajo los iconos

Fecha: 2026-12-13 · App `versionCode 45` · `versionName 5.13`

## Cambio

Cada uno de los 5 círculos inferiores ahora lleva su nombre debajo:

- Panel
- Historial
- Ajustes
- Refrescar
- Subir

### Detalles

- Cada ítem es un bloque vertical: círculo de 46 dp + etiqueta de 10 sp.
- Etiqueta en gris suave; en acento cuando la sección está activa.
- El círculo conserva su borde y relleno; el contenedor de la fila sigue transparente.
- La fila ahora usa `WRAP_CONTENT` en altura para acomodar los nombres.
- Se mantiene el overlay sobre el contenido y la barra Android transparente.
- Las etiquetas se leen con TalkBack; el bloque completo es clicable.

## Verificación

- CI `build`: success.
- Release `v5.13`: pública, no draft.
- APK: `45 / 5.13`.

## Prueba

1. Abre la app: cada círculo debe tener su nombre debajo.
2. Verifica que Panel/Historial/Ajustes se marcan en azul al estar activos.
3. Refrescar y Subir deben mostrar su etiqueta y funcionar igual.
4. Comprueba que los nombres no se cortan ni se solapan.
5. Confirma que la fila sigue sin fondo sólido.
