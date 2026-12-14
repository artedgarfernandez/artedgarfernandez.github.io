# Informe — Panel v72 / Worker v73: tarjetas de métricas igualadas a “Mejor día”

Fecha: 2026-12-14 · Panel `v72` · Worker `v73` · App sin cambios (`5.16`)

## Cambios

- **Eliminado el título “Más métricas”** y su subtítulo.
- Las 8 tarjetas de métricas ahora usan **la misma rejilla y el mismo estilo que “Mejor día”**:
  - 2 columnas (igual que las tarjetas destacadas).
  - Mismo padding: `.9rem 1rem`.
  - Altura mínima común: 96 px.
  - Etiqueta de 0.62 rem, valor de 1.15 rem y subtítulo de 0.72 rem.
  - Cada tarjeta añade “vs. periodo anterior” para igualar las tres líneas de las destacadas.
- Resultado: 8 tarjetas en 4 filas de 2, sin huecos; las 6 destacadas en 3 filas de 2.
- Se eliminó el CSS de la cabecera que ya no se usa.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v73","db":true,"fcm":true}`.

## Prueba

1. Abre Resumen: no debe aparecer “Más métricas”.
2. Las 8 tarjetas deben verse del mismo tamaño que “Mejor día”.
3. Deben quedar 4 filas de 2, sin huecos.
4. Revisa móvil y tema claro/oscuro.
