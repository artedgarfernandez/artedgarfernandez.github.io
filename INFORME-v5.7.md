# Informe — v5.7: eliminación del Hoy nativo

Fecha: 2026-12-13 · App `versionCode 39` · `versionName 5.7`

## Decisión

El “Hoy” nativo duplicaba el panel y además medía distinto (ayer+hoy por `1daysAgo`, y conversión con otro denominador). Se elimina: el **panel es la pantalla principal**.

## Cambios

- Eliminada `HoyActivity`.
- `SplashActivity`: onboarding o PIN → `MainActivity`; ya no existe el destino Hoy.
- `LockActivity`: tras el PIN siempre abre `MainActivity` (con `panel_seccion` si viene de una notificación).
- `Navegacion`: la barra inferior queda en **Panel · Historial · Ajustes**; se quitó el ítem Hoy.
- `AndroidManifest.xml`: eliminada la activity `HoyActivity`.
- Eliminado `menu_bottom.xml` (menú viejo sin uso).
- `WelcomeActivity` ya terminaba en `MainActivity`; sin cambios.

## Comportamiento resultante

- Arranque: Splash → (Welcome si es la primera vez) → (PIN si está activo) → Panel.
- Si no hay sesión, el panel muestra su login dentro del WebView.
- Notificaciones y widget siguen abriendo `LockActivity`; al desbloquear van al panel, con la sección correspondiente.
- Barra inferior: Panel, Historial, Ajustes.

## Verificación

- CI `build`: success.
- Release `v5.7`: pública, no draft.
- APK: `39 / 5.7`.
- Sin referencias a `HoyActivity`, `nav_hoy` ni `menu_bottom`.

## Pendiente

- QA final en dispositivo: arranque, PIN, login del panel, notificaciones con sección, Historial, Ajustes, widget y tema.
- Limpieza menor opcional: `ic_home` quedó sin uso.
