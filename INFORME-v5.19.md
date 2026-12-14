# Informe — v5.19: cuota silenciada y avisos técnicos fuera del Historial

Fecha: 2026-12-14 · App `versionCode 51` · `versionName 5.19` · Panel `v82` · Worker `v83`

## Worker

- Los errores de **cuota de GA4** (`exhausted`, `quota`, `rate limit`, `429`) ya **no se envían al teléfono**; solo se escriben en el log del Worker.
- Los avisos técnicos que no son de cuota se limitan a **1 por hora** usando D1 (`event_state`, clave `last-tecnico`).
- Se envían con título **“Aviso técnico”** y dato `tecnico=1`.
- El refresco de tiempo real del panel bajó de **30 s a 60 s**, reduciendo el consumo de cuota.

## App

- `PanelMessagingService` detecta `tecnico=1` o `evento=alerta`.
- Esos avisos:
  - Se muestran como notificación (respetando horas de silencio).
  - **No se guardan en el Historial**, así que no se mezclan con visitas, obras o clics.
- Los avisos antiguos que ya estaban en el Historial permanecen; se pueden borrar con “Vaciar”.

## Verificación

- CI `build`: success.
- Release `v5.19`: pública.
- APK: `51 / 5.19`.
- `/health` → `{"ok":true,"version":"v83","db":true,"fcm":true}`.
- Código verificado: intervalo 60 s, filtro de cuota y throttle 1/h.

## Prueba

1. Instala v5.19.
2. Entra a Historial y pulsa “Vaciar” para quitar los avisos técnicos viejos.
3. Cuando ocurra un error de cuota, no debe llegar como notificación ni guardarse.
4. Si hay un aviso técnico real, debe llegar como “Aviso técnico” y no aparecer en el Historial.
