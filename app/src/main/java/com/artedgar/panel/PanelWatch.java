package com.artedgar.panel;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.util.Log;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Iterator;
import java.util.Locale;

public final class PanelWatch {
    private static final String CHANNEL = "panel_eventos";
    private static final String BASE = "https://panel-trafico.artedgarfernandez.workers.dev/";
    private static final String WATCH_URL = BASE + "api/watch";
    private static final String URL_RESUMEN = BASE + "api/summary";

    private PanelWatch() { }

    private static void ponerCookie(HttpURLConnection c) {
        try {
            String cookie = android.webkit.CookieManager.getInstance().getCookie(BASE);
            if (cookie != null && cookie.length() > 0) c.setRequestProperty("Cookie", cookie);
        } catch (Exception e) { }
    }

    public static void crearCanal(Context ctx) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Eventos del panel", NotificationManager.IMPORTANCE_DEFAULT);
            nm.createNotificationChannel(ch);
        }
    }

    public static void notificarFcm(Context ctx, String titulo, String texto) {
        notificarFcm(ctx, titulo, texto, null);
    }

    public static void notificarFcm(Context ctx, String titulo, String texto, String seccion) {
        notificar(ctx, titulo, texto, null, seccion);
    }

    public static void registrarToken(Context ctx, String token) {
        if (token == null || token.isEmpty()) return;
        final String t = token;
        new Thread(new Runnable() {
            @Override
            public void run() {
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(BASE + "api/register-device").openConnection();
                    c.setRequestMethod("POST");
                    c.setDoOutput(true);
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(20000);
                    c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    c.setRequestProperty("Accept", "application/json");
                    ponerCookie(c);
                    java.io.OutputStream os = c.getOutputStream();
                    os.write(("{\"token\":\"" + t + "\",\"platform\":\"android\"}").getBytes("UTF-8"));
                    os.close();
                    c.getResponseCode();
                    c.disconnect();
                } catch (Exception e) {
                    if (c != null) c.disconnect();
                }
            }
        }).start();
    }

    public static void comprobar(Context ctx) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(WATCH_URL).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            c.setRequestProperty("Accept", "application/json");
            ponerCookie(c);
            int code = c.getResponseCode();
            if (code != 200) return;

            StringBuilder sb = new StringBuilder();
            BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream()));
            String linea;
            while ((linea = r.readLine()) != null) sb.append(linea);
            r.close();

            JSONObject json = new JSONObject(sb.toString());
            JSONObject events = json.optJSONObject("events");
            if (events == null) return;
            JSONObject detalles = json.optJSONObject("detalles");

            SharedPreferences sp = ctx.getSharedPreferences("panel", Context.MODE_PRIVATE);
            JSONObject prev = new JSONObject(sp.getString("last", "{}"));

            StringBuilder aviso = new StringBuilder();
            String titulo = "Nuevo evento en tu web";
            String imagen = null;
            int eventos = 0;
            Iterator<String> it = events.keys();
            while (it.hasNext()) {
                String nombre = it.next();
                if (!importante(nombre)) continue;
                if (!Ajustes.aviso(ctx, nombre)) continue;
                int ahora = events.optInt(nombre, 0);
                int antes = prev.optInt(nombre, 0);
                if (ahora > antes) {
                    if (eventos == 0) titulo = tituloPara(nombre);
                    eventos++;
                    JSONObject det = detalles != null ? detalles.optJSONObject(nombre) : null;
                    if (imagen == null && nombre.equals("obra_abierta") && det != null) {
                        imagen = ObrasMap.imagen(det.optString("obra", ""));
                    }
                    if (aviso.length() > 0) aviso.append("\n");
                    aviso.append(mensaje(nombre, ahora - antes, det));
                }
            }

            sp.edit().putString("last", events.toString()).apply();
            Ajustes.marcarChequeo(ctx, "OK");

            if (aviso.length() > 0) {
                if (eventos > 1) titulo = "Nuevos eventos en tu web";
                if (!Ajustes.enSilencio(ctx)) notificar(ctx, titulo, aviso.toString(), imagen);
            }

            if (Ajustes.alertaActiva(ctx)) {
                int umbral = Ajustes.alertaUmbral(ctx);
                int visitas = events.optInt("page_view", 0);
                long ahoraMs = System.currentTimeMillis();
                if (visitas >= umbral && ahoraMs - Ajustes.ultimaAlerta(ctx) > 3600000L
                        && !Ajustes.enSilencio(ctx)) {
                    notificar(ctx, "Alerta de tráfico",
                            visitas + " visitas en los últimos 30 minutos", null);
                    Ajustes.setUltimaAlerta(ctx, ahoraMs);
                }
            }
        } catch (Exception e) {
            Log.e("panel", "comprobar", e);
            String detalle = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
            Ajustes.marcarChequeo(ctx, "Error: " + detalle);
        } finally {
            if (c != null) c.disconnect();
        }
    }

    public static void resumenDiario(Context ctx) {
        if (!Ajustes.resumenActivo(ctx)) return;
        Calendar cal = Calendar.getInstance();
        int ahora = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
        if (ahora < Ajustes.resumenHora(ctx)) return;
        String hoy = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        if (hoy.equals(Ajustes.ultimoResumen(ctx))) return;

        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(URL_RESUMEN).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            c.setRequestProperty("Accept", "application/json");
            ponerCookie(c);
            if (c.getResponseCode() != 200) return;

            StringBuilder sb = new StringBuilder();
            BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream()));
            String linea;
            while ((linea = r.readLine()) != null) sb.append(linea);
            r.close();

            JSONObject json = new JSONObject(sb.toString());
            int users = json.optInt("users", 0);
            int sessions = json.optInt("sessions", 0);
            int views = json.optInt("views", 0);
            JSONObject ev = json.optJSONObject("events");

            String texto;
            if (users == 0 && sessions == 0 && views == 0) {
                texto = "Ayer no hubo actividad en la web.";
            } else {
                texto = users + " visitas · " + sessions + " sesiones · " + views + " páginas vistas";
                int obras = ev != null ? ev.optInt("obra_abierta", 0) : 0;
                int wa = ev != null ? ev.optInt("whatsapp_click", 0) : 0;
                int mail = ev != null ? ev.optInt("email_click", 0) : 0;
                int tel = ev != null ? ev.optInt("telefono_click", 0) : 0;
                if (obras + wa + mail + tel > 0) {
                    texto += "\nObras: " + obras + " · WhatsApp: " + wa + " · Correo: " + mail + " · Teléfono: " + tel;
                }
            }

            notificar(ctx, "Resumen de ayer", texto);
            Ajustes.setUltimoResumen(ctx, hoy);
        } catch (Exception e) {
            Log.e("panel", "resumen", e);
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static boolean importante(String n) {
        return n.equals("page_view") || n.equals("obra_abierta") || n.equals("whatsapp_click")
                || n.equals("email_click") || n.equals("telefono_click");
    }

    private static String etiqueta(String n) {
        if (n.equals("page_view")) return "Visita a la web";
        if (n.equals("obra_abierta")) return "Obra abierta";
        if (n.equals("whatsapp_click")) return "Clic en WhatsApp";
        if (n.equals("email_click")) return "Clic en correo";
        if (n.equals("telefono_click")) return "Clic en teléfono";
        return n;
    }

    private static String tituloPara(String n) {
        if (n.equals("page_view")) return "Nueva visita";
        if (n.equals("obra_abierta")) return "Obra abierta";
        if (n.equals("whatsapp_click")) return "Clic en WhatsApp";
        if (n.equals("email_click")) return "Clic en correo";
        if (n.equals("telefono_click")) return "Clic en teléfono";
        return "Nuevo evento";
    }

    private static String mensaje(String n, int delta, JSONObject d) {
        String extra = delta > 1 ? " (+" + delta + ")" : "";
        String pagina = d != null ? d.optString("pagina", "") : "";
        String pais = d != null ? d.optString("pais", "") : "";
        String disp = d != null ? traducirDispositivo(d.optString("dispositivo", "")) : "";
        String obra = d != null ? d.optString("obra", "") : "";

        if (n.equals("page_view")) {
            String quien = pais.isEmpty() ? "" : " desde " + pais;
            String como = disp.isEmpty() ? "" : " · " + disp;
            if (pagina.isEmpty()) return "Nueva visita" + quien + como + extra;
            return "Visita a " + pagina + quien + como + extra;
        }
        if (n.equals("obra_abierta")) {
            return "Abrieron " + (obra.isEmpty() ? "una obra" : "«" + obra + "»") + extra;
        }
        if (n.equals("whatsapp_click")) {
            return "Clic en WhatsApp" + (pagina.isEmpty() ? "" : " desde " + pagina) + extra;
        }
        if (n.equals("email_click")) {
            return "Clic en correo" + (pagina.isEmpty() ? "" : " desde " + pagina) + extra;
        }
        if (n.equals("telefono_click")) {
            return "Clic en teléfono" + (pagina.isEmpty() ? "" : " desde " + pagina) + extra;
        }
        return etiqueta(n) + extra;
    }

    private static String traducirDispositivo(String d) {
        if (d.equals("mobile")) return "móvil";
        if (d.equals("desktop")) return "escritorio";
        if (d.equals("tablet")) return "tablet";
        return d;
    }

    public static void probar(Context ctx) {
        notificar(ctx, "Notificación de prueba", "Si ves esto, los avisos están funcionando.");
    }

    public static void probarNotificacion(Context ctx) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(BASE + "api/test-push").openConnection();
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(20000);
                    c.setRequestProperty("Accept", "application/json");
                    ponerCookie(c);
                    c.getResponseCode();
                    c.disconnect();
                } catch (Exception e) {
                    if (c != null) c.disconnect();
                }
            }
        }).start();
    }

    private static void notificar(Context ctx, String titulo, String texto) {
        notificar(ctx, titulo, texto, null, null);
    }

    private static void notificar(Context ctx, String titulo, String texto, String imagenUrl) {
        notificar(ctx, titulo, texto, imagenUrl, null);
    }

    private static void notificar(Context ctx, String titulo, String texto, String imagenUrl, String seccion) {
        Historial.agregar(ctx, titulo, texto);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Eventos del panel", NotificationManager.IMPORTANCE_DEFAULT);
            nm.createNotificationChannel(ch);
        }

        Intent i = new Intent(ctx, LockActivity.class);
        if (seccion != null) i.putExtra("panel_seccion", seccion);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            b = new Notification.Builder(ctx, CHANNEL);
        } else {
            b = new Notification.Builder(ctx);
        }

        b.setSmallIcon(android.R.drawable.stat_notify_chat)
                .setContentTitle(titulo)
                .setContentText(texto)
                .setContentIntent(pi)
                .setAutoCancel(true);

        if (imagenUrl != null) {
            Bitmap bmp = descargar(imagenUrl);
            if (bmp != null) {
                b.setLargeIcon(bmp);
                b.setStyle(new Notification.BigPictureStyle()
                        .bigPicture(bmp)
                        .bigLargeIcon((Bitmap) null));
            } else {
                b.setStyle(new Notification.BigTextStyle().bigText(texto));
            }
        } else {
            b.setStyle(new Notification.BigTextStyle().bigText(texto));
        }

        nm.notify((int) (System.currentTimeMillis() % 100000), b.build());
    }

    private static Bitmap descargar(String url) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(8000);
            c.setRequestProperty("User-Agent", "PanelTrafico/2.4");
            if (c.getResponseCode() != 200) return null;
            InputStream is = c.getInputStream();
            Bitmap bmp = BitmapFactory.decodeStream(is);
            is.close();
            return bmp;
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
