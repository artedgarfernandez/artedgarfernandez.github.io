package com.artedgar.panel;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

public class WatchService extends Service {
    public static final String ACCION_DETENER = "detener";
    private static final String CHANNEL = "panel_servicio";
    private static final int NOTIF_ID = 1701;

    private ScheduledExecutorService executor;

    public static void iniciar(Context ctx) {
        Intent i = new Intent(ctx, WatchService.class);
        if (Build.VERSION.SDK_INT >= 26) {
            ctx.startForegroundService(i);
        } else {
            ctx.startService(i);
        }
    }

    public static void detener(Context ctx) {
        Ajustes.setServicio(ctx, false);
        ctx.stopService(new Intent(ctx, WatchService.class));
    }

    public static void reiniciar(Context ctx) {
        ctx.stopService(new Intent(ctx, WatchService.class));
        if (Ajustes.servicio(ctx)) iniciar(ctx);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACCION_DETENER.equals(intent.getAction())) {
            Ajustes.setServicio(this, false);
            stopSelf();
            return START_NOT_STICKY;
        }

        crearCanal();
        Notification notificacion = construirNotificacion();
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIF_ID, notificacion, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(NOTIF_ID, notificacion);
        }

        final int minutos = Math.max(1, Math.min(60, Ajustes.intervalo(this)));
        if (executor == null) {
            executor = Executors.newSingleThreadScheduledExecutor();
            executor.scheduleWithFixedDelay(new Runnable() {
                @Override
                public void run() {
                    PanelWatch.comprobar(WatchService.this);
                    PanelWatch.resumenDiario(WatchService.this);
                    WidgetUpdater.actualizar(WatchService.this);
                }
            }, 5, minutos * 60L, TimeUnit.SECONDS);
        }

        return START_STICKY;
    }

    private void crearCanal() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Vigilancia del panel", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Mantiene la app revisando eventos nuevos cada 2 minutos");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
    }

    private Notification construirNotificacion() {
        Intent abrir = new Intent(this, LockActivity.class);
        PendingIntent piAbrir = PendingIntent.getActivity(this, 0, abrir,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent detener = new Intent(this, WatchService.class);
        detener.setAction(ACCION_DETENER);
        PendingIntent piDetener = PendingIntent.getService(this, 1, detener,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent ajustes = new Intent(this, SettingsActivity.class);
        PendingIntent piAjustes = PendingIntent.getActivity(this, 2, ajustes,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            b = new Notification.Builder(this, CHANNEL);
        } else {
            b = new Notification.Builder(this);
        }

        b.setSmallIcon(android.R.drawable.stat_notify_sync)
                .setContentTitle("Panel de tráfico")
                .setContentText("Vigilando cada " + Ajustes.intervalo(this) + " min")
                .setContentIntent(piAbrir)
                .setOngoing(true)
                .addAction(android.R.drawable.ic_menu_preferences, "Ajustes", piAjustes)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Detener", piDetener);

        return b.build();
    }

    @Override
    public void onDestroy() {
        if (executor != null) {
            executor.shutdownNow();
            executor = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
