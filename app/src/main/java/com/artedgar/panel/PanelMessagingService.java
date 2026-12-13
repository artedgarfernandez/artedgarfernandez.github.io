package com.artedgar.panel;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

public class PanelMessagingService extends FirebaseMessagingService {

    @Override
    public void onCreate() {
        super.onCreate();
        PanelWatch.crearCanal(this);
    }

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        PanelWatch.registrarToken(this, token);
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        String titulo = "Panel de tráfico";
        String cuerpo = "";
        if (message.getNotification() != null) {
            if (message.getNotification().getTitle() != null) titulo = message.getNotification().getTitle();
            if (message.getNotification().getBody() != null) cuerpo = message.getNotification().getBody();
        }
        if (cuerpo.isEmpty() && message.getData().containsKey("body")) {
            cuerpo = message.getData().get("body");
        }
        if (!cuerpo.isEmpty()) {
            PanelWatch.notificarFcm(this, titulo, cuerpo);
        }
    }
}
