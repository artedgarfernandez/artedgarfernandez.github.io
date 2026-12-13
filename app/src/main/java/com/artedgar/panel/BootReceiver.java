package com.artedgar.panel;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        // Las notificaciones ahora llegan por FCM; no hace falta arrancar el polling al encender.
    }
}
