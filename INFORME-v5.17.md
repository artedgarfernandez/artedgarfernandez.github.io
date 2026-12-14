# Informe — v5.17: barra oculta en login y nuevo acceso

Fecha: 2026-12-14 · App `versionCode 49` · `versionName 5.17` · Panel `v78` · Worker `v79`

## 1. Barra de 5 iconos en login

- La barra nativa ahora empieza **oculta**.
- `MainActivity` detecta si la URL del WebView contiene `/login`:
  - En login: `GONE`.
  - En panel autenticado: visible.
- Al cerrar sesión, la app vuelve a Main con cookies borradas; el panel redirige a `/login` y la barra ya no aparece.
- El padding inferior del WebView solo se inyecta cuando hay sesión.

## 2. Nuevo login estilo panel

- Mismos tokens del panel (fondo, superficie, línea, texto, acento).
- Tarjeta glass con blur, gradiente y sombra, igual que las barras del panel.
- Marca compacta “Tráfico web · Panel privado” con icono.
- Título “Acceso al panel” y subtítulo.
- Campos con estilo del panel, foco en acento, botón en gradiente.
- **Soporte claro/oscuro** automático con `prefers-color-scheme`.
- Se mantienen mostrar/ocultar contraseña, aviso de Bloq Mayús y spinner.
- Se eliminó el nombre personal de la cabecera; el login queda alineado con el panel sin header.

## Verificación

- CI `build`: success.
- Release `v5.17`: pública.
- APK: `49 / 5.17`.
- `/health` → `{"ok":true,"version":"v79","db":true,"fcm":true}`.
- `/login` devuelve la nueva página con “Acceso al panel” y soporte de tema.

## Prueba

1. Instala v5.17.
2. En el panel, cierra sesión desde Ajustes.
3. Debe verse el login **sin** la barra de 5 iconos.
4. Inicia sesión: la barra debe reaparecer.
5. Revisa el login en claro y oscuro.
