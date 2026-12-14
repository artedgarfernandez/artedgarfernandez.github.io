# Informe — Panel v71 / Worker v72: nuevo embudo de conversión

Fecha: 2026-12-13 · Panel `v71` · Worker `v72` · App sin cambios (`5.16`)

## Objetivo

Rediseñar la tarjeta “Embudo de conversión” para que comunique mejor la tasa, la meta y el recorrido visita → conversión.

## Cambios

### Resumen superior
Tres bloques:
- **Conversión**: porcentaje grande en acento.
- **Meta**: evento seleccionado (WhatsApp, correo, etc.).
- **Ratio**: “1 de cada N visitas” convierte.

En móvil, Conversión ocupa el ancho completo y Meta/Ratio van en dos columnas.

### Pasos del embudo
- Paso “Visitas” con conteo, 100% y barra.
- Paso “Meta · …” con acento, borde resaltado, sombra y barra en gradiente.
- Barras más altas y redondeadas; porcentaje del paso meta en acento.
- La meta sigue siendo dinámica con el selector del encabezado.

### Cierre
- Línea final: “487 visitas no llegaron a la meta”.
- Si no hay conversiones: “Ninguna visita llegó a la meta en este periodo”.
- La descripción del encabezado queda “De la visita a la meta”.

### Estilos
- `.embudo-resumen`, `.embudo-pie`, paso meta destacado.
- Adaptado a tema claro/oscuro y a móvil.

## Verificación

- `node --check` y `check-panel`: OK.
- `/health` → `{"ok":true,"version":"v72","db":true,"fcm":true}`.

## Prueba

1. Abre Resumen → Embudo de conversión.
2. Deben verse Conversión, Meta y Ratio arriba.
3. El paso Meta debe estar resaltado en azul.
4. Abajo debe indicar cuántas visitas no convirtieron.
5. Cambia de meta en el selector y comprueba que todo se actualiza.
6. Prueba móvil y tema claro/oscuro.
