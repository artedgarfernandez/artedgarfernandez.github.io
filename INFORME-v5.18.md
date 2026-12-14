# Informe — v5.18: login limpio y barra oculta en acceso

Fecha: 2026-12-14 · App `versionCode 50` · `versionName 5.18` · Panel `v79` · Worker `v80`

## Login

- Eliminados el icono y la marca “Tráfico web · Panel privado”.
- Eliminado el título “Acceso al panel”.
- Queda solo el texto:
  **“Estadísticas privadas de tu portafolio de Arte - Edgar Fernández.”**
- Se mantiene la tarjeta glass, los campos, el botón, el enlace al portafolio y el soporte claro/oscuro.

## Barra de 5 iconos

Se refuerza el ocultado en login:
1. La barra empieza oculta.
2. Si la URL contiene `/login`, se oculta en `onPageFinished`.
3. La app comprueba por JS si existe `#form-acceso` y oculta la barra.
4. El login llama al puente `PanelAndroid.ocultarBarra()` si está disponible.
5. Cuando el panel autenticado termina de cargar, la barra vuelve.

## Importante

El diseño del login se actualiza solo con el Worker, pero **ocultar la barra nativa requiere instalar la v5.18**. Si la app sigue en v5.17 o anterior, el login nuevo se verá pero la barra seguirá apareciendo.

## Verificación

- CI `build`: success.
- Release `v5.18`: pública.
- APK: `50 / 5.18`.
- `/health` → `{"ok":true,"version":"v80","db":true,"fcm":true}`.
- `/login` devuelve solo el texto solicitado y el formulario.

## Prueba

1. Instala v5.18.
2. Cierra sesión desde Ajustes.
3. El login debe verse sin icono, sin marca y sin la barra de 5 iconos.
4. Inicia sesión: la barra debe reaparecer.
