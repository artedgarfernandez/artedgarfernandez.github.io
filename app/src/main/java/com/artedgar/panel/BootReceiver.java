package com.artedgar.panel;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            MainActivity.programarComprobacion(context);
            if (Ajustes.servicio(context)) {
                try {
                    WatchService.iniciar(context);
                } catch (Exception e) {
                    // Android 12+ puede bloquear el arranque en segundo plano
                }
            }
        }
    }
}
