package com.artedgar.panel;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public final class PanelWatch {
    private static final String CHANNEL = "panel_eventos";

    private PanelWatch() { }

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
        notificar(ctx, titulo, texto, null, seccion, true);
    }

    public static void notificarFcmTecnico(Context ctx, String titulo, String texto) {
        notificar(ctx, titulo, texto, null, "sec-resumen", false);
    }

    public static void notificarAlerta(Context ctx, String titulo, String texto) {
        notificar(ctx, titulo, texto, null, "sec-resumen", false);
    }

    public static void registrarToken(Context ctx, String token) {
        if (token == null || token.isEmpty()) return;
        final String t = token;
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    Api.postJson("api/register-device", "{\"token\":\"" + t + "\",\"platform\":\"android\"}");
                } catch (Exception e) { }
            }
        }).start();
    }

    public static void probarNotificacion(Context ctx) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    Api.postJson("api/test-push", "{}");
                } catch (Exception e) {
                    String detalle = e.getMessage() != null ? e.getMessage() : "sin conexión";
                    notificarFcmTecnico(ctx, "Prueba local", "El servidor de push no respondió (" + detalle + ").");
                }
            }
        }).start();
    }

    private static void notificar(Context ctx, String titulo, String texto, String imagenUrl, String seccion, boolean guardar) {
        if (guardar) Historial.agregar(ctx, titulo, texto);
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

        b.setSmallIcon(R.drawable.ic_notificacion)
                .setContentTitle(titulo)
                .setContentText(texto)
                .setContentIntent(pi)
                .setAutoCancel(true);

        if (imagenUrl != null) {
            Bitmap bmp = descargar(imagenUrl);
            if (bmp != null) {
                b.setLargeIcon(bmp);
                b.setStyle(new Notification.BigPictureStyle().bigPicture(bmp).bigLargeIcon((Bitmap) null));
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
            c.setRequestProperty("User-Agent", "PanelTrafico/5");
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
