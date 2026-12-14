# Informe — Panel v84 / Worker v85: Resumen minimalista con efectos

Fecha: 2026-12-14 · Panel `v84` · Worker `v85` · App sin cambios (`5.19`)

## Tarjetas del Resumen

- Fondo más plano: gradiente suave en lugar de superficie sólida.
- Borde muy tenue (45 % de la línea) en vez de borde marcado.
- Sin sombra por defecto; sombra solo al pasar el cursor.
- Efecto hover:
  - Elevación de 2 px.
  - Resplandor radial suave en la esquina superior.
  - Borde que se tiñe de acento.
- Se mantienen los 18 tarjetones en 2 columnas y sus tamaños.
- Las tarjetas de gráficos/comparativa/embudo/mapa también usan fondo suave y borde tenue.

## Embudo de conversión

- Se eliminaron las tres cajas del resumen.
- Ahora hay **dos bloques planos**:
  - Conversión grande + “3 de 490 visitas”.
  - Ratio + “Meta · WhatsApp”.
- Los pasos ya no son cajas:
  - Fila con nombre, número y porcentaje.
  - Línea fina de separación.
  - Barra de 5 px.
- La meta se destaca solo con el porcentaje en acento y un resplandor suave en su barra.
- Pie con “487 visitas no llegaron a la meta”.
- Sin bordes gruesos, sin fondos de caja, sin sombra pesada.

## Efectos

- Barras del embudo con transición de ancho.
- Glow sutil en la barra de la meta.
- Hover en las filas del embudo.
- Hover en tarjetas con elevación + resplandor.
- Respeta `prefers-reduced-motion`.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v85","db":true,"fcm":true}`.

## Prueba

1. Abre el Resumen en escritorio y móvil.
2. Pasa el cursor por las tarjetas: deben elevarse con un resplandor suave.
3. Revisa el embudo: dos bloques arriba, pasos con líneas finas, barras.
4. Prueba tema claro/oscuro.
