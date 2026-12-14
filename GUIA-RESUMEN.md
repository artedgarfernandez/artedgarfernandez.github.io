# Guía del Resumen del panel

Esta guía explica cada tarjeta de la pestaña **Resumen**, qué mide y cómo leerla.

## Antes de empezar: de dónde salen los datos

- Fuente: **Google Analytics 4**, propiedad de tu portafolio.
- Zona horaria: la de la propiedad de GA4, no la del teléfono.
- Datos históricos: GA4 puede tardar hasta 48 h en procesarlos del todo.
- Tiempo real: últimos 30 minutos.
- Caché del panel: 15 minutos. El botón de refrescar fuerza una consulta nueva.
- Rangos:
  - **Hoy**: solo el día de hoy.
  - **Ayer**: solo el día de ayer.
  - **3 / 7 / 28 / 90 días**: esa cantidad exacta de días, contando hoy.
  - **Todo**: desde el 1 de abril de 2026 hasta hoy.
- Los chips de comparación usan el **periodo anterior de igual duración**.

---

## 1. Ahora mismo (tiempo real)

No es una tarjeta histórica: es el pulso del momento.

- **Usuarios ahora**: personas activas en los últimos 30 minutos.
- **Páginas**: páginas que están viendo ahora.
- **Eventos**: eventos recientes (visitas, obras, clics…).
- Se actualiza cada **60 segundos**.
- Puede no coincidir con “Usuarios únicos” porque el histórico tarda en procesarse.

---

## 2. Tarjetas principales (4)

### Usuarios únicos
- Qué es: **usuarios activos** (`activeUsers`) en el periodo.
- No es el total histórico de personas: es cuántas personas distintas estuvieron activas en ese rango.
- La tarjeta es la protagonista: número grande, chip de variación y minigráfico.
- El chip compara con el periodo anterior: verde si sube, rojo si baja.

### Sesiones
- Qué es: número de **sesiones** (`sessions`).
- Una persona puede abrir varias sesiones.
- Una sesión se cierra tras unos 30 minutos de inactividad (configuración de GA4).
- Útil para saber cuántas visitas reales hubo, no solo cuántas personas.

### Meta · [evento]
- Qué es: cuántas veces ocurrió el **evento meta** elegido.
- Por defecto: **WhatsApp** (`whatsapp_click`).
- El evento se puede cambiar en el selector “Meta” del Embudo; también cambia la tarjeta y “Páginas que convierten”.
- Si el evento no aparece en los datos del periodo, muestra 0.

### Conversión a meta
- Fórmula: **eventos meta ÷ eventos `page_view` × 100**.
- Ejemplo: 3 WhatsApp ÷ 490 visitas = **0,6 %**.
- Ojo: el denominador es el evento `page_view`, no la métrica “Páginas vistas” (`screenPageViews`). Pueden diferir.
- La barra bajo el valor muestra visualmente esa tasa.

---

## 3. Más métricas (8 tarjetas)

### Nuevos
- `newUsers`: personas que visitaron por primera vez en el periodo.
- Si es alto, estás atrayendo gente nueva; si es bajo, vuelven los mismos.

### Con interacción
- `engagedSessions`: sesiones que duraron más de 10 s, tuvieron una conversión o vieron 2+ páginas.
- Es un conteo de sesiones, no un porcentaje.

### Páginas vistas
- `screenPageViews`: total de páginas/screens vistas.
- No es lo mismo que `page_view` (evento) ni que “páginas únicas”.

### Páginas/sesión
- `screenPageViewsPerSession`: promedio de páginas vistas por sesión.
- Más alto suele indicar más interés, pero depende del tipo de web.

### Duración media
- `averageSessionDuration`: duración media de la sesión.
- Se muestra en minutos y segundos.

### Interacción
- `engagementRate`: porcentaje de sesiones con interacción sobre el total.
- Es la versión porcentual de “Con interacción”.

### Eventos clave
- `keyEvents`: eventos marcados como **clave** en GA4.
- No es lo mismo que el evento meta elegido: un evento puede ser meta del panel y no estar marcado como clave en GA4.

### Rebote
- `bounceRate`: porcentaje de sesiones sin interacción.
- **Más bajo es mejor**; por eso su chip se invierte: bajar sale en verde.

---

## 4. Tarjetas destacadas (6)

Siempre son 6 para que la rejilla quede completa. Si falta un dato, se rellena con otra tarjeta real.

### Mejor día
- Día del periodo con más **usuarios activos**.
- Muestra la fecha y cuántos usuarios tuvo.

### País principal
- País con más usuarios.
- Muestra el país y el número de usuarios.
- Si GA4 no devuelve país (o viene “(not set)”), no se muestra y entra un relleno.

### Página top
- Página con más **páginas vistas** (`screenPageViews`).
- Muestra la ruta y las vistas.

### Canal top
- Canal de adquisición con más **sesiones** (Direct, Organic Search, Social…).
- Muestra el canal y las sesiones.

### Dispositivo
- Categoría de dispositivo con más usuarios (móvil, escritorio, tablet).
- Muestra el porcentaje sobre el total de usuarios.

### Evento top
- Evento más frecuente del periodo.
- Muestra el nombre y cuántas veces ocurrió.
- Muchas veces el top es `page_view`, porque es el evento más común.

### Rellenos posibles
Si falta alguno de los anteriores, se usan en este orden:
1. **Eventos totales**: suma de todos los eventos.
2. **Sesiones**.
3. **Usuarios**.
4. **Páginas vistas**.
5. **Conversión** o **Sin datos**.

Así nunca queda un hueco a la derecha.

---

## 5. Evolución

- Gráfico de líneas/área con la evolución diaria de usuarios, sesiones y vistas en el rango elegido.
- Sirve para ver tendencia, picos y caídas.
- Si GA4 aún no ha procesado algún día, puede aparecer un hueco.
- El texto de la derecha indica el rango exacto.

---

## 6. Comparativa histórica

- Usa **snapshots diarios** guardados en la base de datos (no consulta GA4 en vivo).
- Filas:
  - **Usuarios**: suma de usuarios de los días con snapshot.
  - **Sesiones**.
  - **Vistas**.
  - **Eventos**: suma de todos los eventos.
- Cada fila muestra el valor actual, el anterior y el porcentaje de cambio.
- **Rellenar histórico**: carga los últimos 90 días que falten.
- Si no hay snapshots, la tarjeta avisa y ofrece rellenarlos.
- La comparación termina **ayer**, porque los snapshots son de días completos.
- Cuando el rango es “Hoy” o “Ayer”, esta tarjeta usa **28 días** por defecto, no un solo día.

---

## 7. Embudo de conversión

- **Selector Meta**: elige el evento que quieres medir (WhatsApp, correo, teléfono…).
- **Conversión**: meta ÷ `page_view`, en porcentaje.
- **Meta**: nombre del evento elegido.
- **Ratio**: “1 de cada N visitas” convierte. Si no hay conversiones, muestra “—”.
- **Paso Visitas**: eventos `page_view` del periodo, 100 %.
- **Paso Meta**: eventos meta, con su porcentaje sobre las visitas.
- **Pie**: cuántas visitas no llegaron a la meta.
- Cambiar la meta también actualiza la tarjeta principal “Meta” y “Páginas que convierten” en Contenido.

Ejemplo:
- 490 visitas, 3 WhatsApp.
- Conversión: 0,6 %.
- Ratio: 1 de cada 163.
- No convirtieron: 487.

---

## 8. Cuándo te visitan

- Mapa de calor por **día de la semana** y **hora**.
- Cada celda muestra la cantidad de usuarios; más color = más actividad.
- El texto superior indica el mejor día/hora del periodo.
- Usa la zona horaria de GA4.
- Con pocos datos, muchas celdas pueden salir vacías.

---

## 9. Cómo leer todo junto

- **Usuarios** = personas; **Sesiones** = visitas; **Páginas vistas** = consumo.
- Si suben usuarios y sesiones pero baja la conversión, llega más gente pero no encuentra la meta.
- Si sube el rebote y baja la interacción, el contenido o la velocidad no están reteniendo.
- Si “Con interacción” es alto pero “Eventos clave” es bajo, la gente navega pero no completa acciones.
- Si el tiempo real muestra gente pero el histórico “Hoy” está vacío, GA4 aún no ha procesado el día.
- Los chips comparan contra el periodo anterior; un chip vacío significa que no había datos previos o el anterior era 0.
- El evento meta y “Eventos clave” pueden ser distintos: revisa cómo están marcados en GA4.

---

## 10. Nota sobre los rangos

Corregí el conteo para que:
- **3 días** = 3 días exactos.
- **7 días** = 7.
- **28 días** = 28.
- **90 días** = 90.

Antes se incluía un día extra. “Hoy” y “Ayer” siempre fueron fechas exactas.
