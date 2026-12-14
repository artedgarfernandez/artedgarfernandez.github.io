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
        String evento = message.getData().get("evento");
        String titulo = message.getData().get("titulo");
        String cuerpo = message.getData().get("cuerpo");
        if (titulo == null || titulo.isEmpty()) titulo = "Panel de tráfico";
        if (cuerpo == null) cuerpo = "";

        boolean tecnico = "1".equals(message.getData().get("tecnico")) || "alerta".equals(evento);
        boolean permitido;
        if (tecnico) {
            permitido = !Ajustes.enSilencio(this);
        } else if ("prueba".equals(evento)) {
            permitido = true;
        } else if ("resumen".equals(evento)) {
            permitido = Ajustes.resumenActivo(this) && !Ajustes.enSilencio(this);
        } else {
            permitido = (evento == null || Ajustes.aviso(this, evento)) && !Ajustes.enSilencio(this);
        }

        if (permitido && !cuerpo.isEmpty()) {
            if (tecnico) {
                PanelWatch.notificarFcmTecnico(this, titulo, cuerpo);
            } else {
                String seccion = "resumen".equals(evento) ? "sec-resumen" : "sec-actividad";
                if ("prueba".equals(evento)) seccion = "sec-resumen";
                PanelWatch.notificarFcm(this, titulo, cuerpo, seccion);
            }
            WidgetUpdater.actualizar(this);
        }
    }
}
