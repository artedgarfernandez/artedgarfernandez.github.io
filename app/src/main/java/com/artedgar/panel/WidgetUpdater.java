package com.artedgar.panel;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public final class WidgetUpdater {
    private static final String BASE = "https://panel-trafico.artedgarfernandez.workers.dev/";
    private static final String URL = BASE + "api/widget";

    private WidgetUpdater() { }

    public static void actualizar(final Context ctx) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(URL).openConnection();
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(20000);
                    c.setRequestProperty("Accept", "application/json");
                    try {
                        String cookie = android.webkit.CookieManager.getInstance().getCookie(BASE);
                        if (cookie != null && cookie.length() > 0) c.setRequestProperty("Cookie", cookie);
                    } catch (Exception e) { }
                    if (c.getResponseCode() != 200) {
                        mostrar(ctx, -1, 0, 0, 0, "Sin conexión");
                        return;
                    }

                    StringBuilder sb = new StringBuilder();
                    BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream()));
                    String linea;
                    while ((linea = r.readLine()) != null) sb.append(linea);
                    r.close();

                    JSONObject json = new JSONObject(sb.toString());
                    JSONObject now = json.optJSONObject("now");
                    JSONObject today = json.optJSONObject("today");
                    int ahora = now != null ? now.optInt("activeUsers", 0) : 0;
                    int users = today != null ? today.optInt("users", 0) : 0;
                    int sesiones = today != null ? today.optInt("sessions", 0) : 0;
                    int views = today != null ? today.optInt("views", 0) : 0;
                    String hora = new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date());
                    mostrar(ctx, ahora, users, sesiones, views, hora);
                } catch (Exception e) {
                    mostrar(ctx, -1, 0, 0, 0, "Sin conexión");
                } finally {
                    if (c != null) c.disconnect();
                }
            }
        }).start();
    }

    private static void mostrar(Context ctx, int ahora, int users, int sesiones, int views, String actualizado) {
        Ui.aplicarTema(ctx);
        AppWidgetManager man = AppWidgetManager.getInstance(ctx);
        ComponentName comp = new ComponentName(ctx, PanelWidget.class);
        int[] ids = man.getAppWidgetIds(comp);
        if (ids == null || ids.length == 0) return;

        int raiz = ctx.getResources().getIdentifier("widget_raiz", "id", ctx.getPackageName());
        int idAhora = ctx.getResources().getIdentifier("widget_ahora", "id", ctx.getPackageName());
        int idHoy = ctx.getResources().getIdentifier("widget_hoy", "id", ctx.getPackageName());
        int idVistas = ctx.getResources().getIdentifier("widget_vistas", "id", ctx.getPackageName());
        int idAct = ctx.getResources().getIdentifier("widget_actualizado", "id", ctx.getPackageName());
        int idRefresh = ctx.getResources().getIdentifier("widget_refresh", "id", ctx.getPackageName());
        int idTitulo = ctx.getResources().getIdentifier("widget_titulo", "id", ctx.getPackageName());
        int idAhoraLabel = ctx.getResources().getIdentifier("widget_ahora_label", "id", ctx.getPackageName());

        boolean error = ahora < 0;

        for (int id : ids) {
            Bundle opts = man.getAppWidgetOptions(id);
            int alto = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0) : 0;
            boolean grande = alto >= 130;

            int layout = ctx.getResources().getIdentifier(
                    grande ? "widget_panel_grande" : "widget_panel", "layout", ctx.getPackageName());
            if (layout == 0) {
                layout = ctx.getResources().getIdentifier("widget_panel", "layout", ctx.getPackageName());
            }
            if (layout == 0) continue;

            RemoteViews rv = new RemoteViews(ctx.getPackageName(), layout);
            if (raiz != 0) rv.setInt(raiz, "setBackgroundColor", Ui.TARJETA);
            if (idTitulo != 0) rv.setTextColor(idTitulo, Ui.SUAVE);
            if (idAhoraLabel != 0) rv.setTextColor(idAhoraLabel, Ui.SUAVE);
            if (idAct != 0) rv.setTextColor(idAct, Ui.SUAVE);
            if (idRefresh != 0) rv.setTextColor(idRefresh, Ui.ACENTO);
            if (idAhora != 0) {
                rv.setTextViewText(idAhora, error ? "—" : String.valueOf(ahora));
                rv.setTextColor(idAhora, Ui.TEXTO);
            }

            String textoHoy;
            if (error) {
                textoHoy = "Hoy: —";
            } else if (grande) {
                textoHoy = "Hoy: " + users + " visitas · " + sesiones + " sesiones";
            } else {
                textoHoy = "Hoy: " + users + " visitas";
            }
            if (idHoy != 0) {
                rv.setTextViewText(idHoy, textoHoy);
                rv.setTextColor(idHoy, Ui.TEXTO);
            }

            if (idVistas != 0) {
                rv.setTextViewText(idVistas, error ? "— páginas vistas" : views + " páginas vistas");
                rv.setTextColor(idVistas, Ui.SUAVE);
            }
            if (idAct != 0) rv.setTextViewText(idAct, actualizado);

            Intent abrir = new Intent(ctx, LockActivity.class);
            PendingIntent piAbrir = PendingIntent.getActivity(ctx, 0, abrir,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            if (raiz != 0) rv.setOnClickPendingIntent(raiz, piAbrir);

            Intent refresh = new Intent(ctx, PanelWidget.class);
            refresh.setAction(PanelWidget.ACCION_REFRESH);
            PendingIntent piRefresh = PendingIntent.getBroadcast(ctx, 1, refresh,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            if (idRefresh != 0) rv.setOnClickPendingIntent(idRefresh, piRefresh);

            man.updateAppWidget(id, rv);
        }
    }
}
