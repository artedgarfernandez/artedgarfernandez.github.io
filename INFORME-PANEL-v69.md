# Informe — Panel v69 / Worker v70: tarjetas destacadas uniformes y sin huecos

Fecha: 2026-12-13 · Panel `v69` · Worker `v70` · App sin cambios (`5.16`)

## Problema

Las tarjetas destacadas del Resumen (Mejor día, País principal, Página top, Canal top, Dispositivo, Evento top) podían quedar en 5 cuando faltaba “País principal”. La rejilla dejaba el hueco a la derecha de “Evento top”.

## Solución

### Siempre 6 tarjetas
- Se mantienen las tarjetas disponibles.
- Si faltan, se rellenan con datos reales en este orden:
  1. **Eventos totales** (si hay eventos).
  2. **Sesiones**.
  3. **Usuarios**.
  4. **Páginas vistas**.
  5. **Conversión** o “Sin datos” como último recurso.
- El resultado es siempre 6 tarjetas, sin huecos.

### Rejilla uniforme
- Escritorio: **3 columnas** (2 filas de 3).
- Móvil: **2 columnas** (3 filas de 2).
- Las tarjetas se estiran a la misma altura de su fila.
- Se eliminó el `auto-fit` que podía dejar celdas vacías según el ancho.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v70","db":true,"fcm":true}`.

## Prueba

1. Abre Resumen.
2. Debe haber 6 tarjetas destacadas, sin espacio vacío a la derecha.
3. Si no hay “País principal”, debe aparecer “Eventos totales” o el relleno correspondiente.
4. Prueba móvil: 2 columnas, 3 filas completas.
5. Revisa tema claro/oscuro.
