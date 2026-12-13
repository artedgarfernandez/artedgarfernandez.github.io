package com.artedgar.panel;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

public class PanelWidget extends AppWidgetProvider {
    public static final String ACCION_REFRESH = "com.artedgar.panel.REFRESH";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        WidgetUpdater.actualizar(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        WidgetUpdater.actualizar(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (ACCION_REFRESH.equals(intent.getAction())) {
            WidgetUpdater.actualizar(context);
        }
    }
}
