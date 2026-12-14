# Informe — v5.15: iconos sin círculo y barra más baja

Fecha: 2026-12-13 · App `versionCode 47` · `versionName 5.15`

## Cambio

- Se quitaron los círculos de fondo de los 5 iconos.
- Queda solo el icono (24 dp) con su nombre debajo.
- La barra glass se reduce en altura:
  - Icono 24 dp en lugar de 46 dp.
  - Menos padding vertical por ítem.
  - Radio de la barra de 22 dp.
- Se mantiene el fondo glass con gradiente, borde y sombra.
- Los 5 ítems siguen repartidos en partes iguales; el activo en acento.
- El overlay y la barra Android transparente no cambian.

## Verificación

- CI `build`: success.
- Release `v5.15`: pública, no draft.
- APK: `47 / 5.15`.

## Prueba

1. Abre la app: los iconos deben verse sin círculo.
2. La barra glass debe ser más baja que antes.
3. Los nombres deben seguir legibles al hacer scroll.
4. Comprueba el activo en azul y el resto en color de texto.
5. Revisa tema claro y oscuro.
