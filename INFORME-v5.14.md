# Informe — v5.14: barra glass bajo los 5 botones

Fecha: 2026-12-13 · App `versionCode 46` · `versionName 5.14`

## Cambio

Los 5 botones inferiores ahora van dentro de una **barra translúcida tipo glass** que los abarca:

- Fondo con gradiente translúcido (arriba más claro, abajo más opaco).
- Esquinas redondeadas de 26 dp.
- Borde de 1 dp y sombra/elevación de 10 dp.
- Márgenes laterales de 12 dp; los 5 ítems se reparten el ancho en partes iguales.
- Variante clara y oscura según el tema.
- Etiquetas en color de texto normal; la sección activa en acento.

La barra sigue siendo un overlay: el contenido pasa por debajo y la barra de Android sigue transparente.

## Nota técnica

Android no ofrece blur real del contenido que hay detrás de una vista arbitraria sobre un WebView. El efecto glass se logra con translucidez + gradiente + borde + sombra; con esta opacidad las letras se leen bien al hacer scroll. Si se quiere más transparente u más opaco, se ajusta el alfa.

## Verificación

- CI `build`: success.
- Release `v5.14`: pública, no draft.
- APK: `46 / 5.14`.

## Prueba

1. Abre la app: la fila debe tener una barra redondeada translúcida detrás.
2. Haz scroll en el panel: el contenido debe verse pasar por debajo de la barra, con las letras legibles.
3. Cambia a tema claro: la barra debe volverse blanquecina translúcida.
4. Comprueba que los 5 nombres siguen completos y alineados.
5. Verifica que la sección activa se marca en azul.
