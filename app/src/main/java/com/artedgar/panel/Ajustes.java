package com.artedgar.panel;

import android.content.Context;
import android.content.SharedPreferences;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Calendar;

public final class Ajustes {
    private static final String PREFS = "panel_ajustes";

    private Ajustes() { }

    private static SharedPreferences p(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static String tema(Context c) {
        return p(c).getString("tema", "sistema");
    }

    public static void setTema(Context c, String v) {
        p(c).edit().putString("tema", v).apply();
    }

    public static boolean onboardingVisto(Context c) {
        return p(c).getBoolean("onboarding_visto", false);
    }

    public static void setOnboardingVisto(Context c, boolean v) {
        p(c).edit().putBoolean("onboarding_visto", v).apply();
    }





    public static boolean aviso(Context c, String evento) {
        return p(c).getBoolean(claveAviso(evento), true);
    }

    public static void setAviso(Context c, String evento, boolean v) {
        p(c).edit().putBoolean(claveAviso(evento), v).apply();
    }

    private static String claveAviso(String evento) {
        if (evento.equals("page_view")) return "avisos_page_view";
        if (evento.equals("obra_abierta")) return "avisos_obra";
        if (evento.equals("whatsapp_click")) return "avisos_whatsapp";
        if (evento.equals("email_click")) return "avisos_email";
        if (evento.equals("telefono_click")) return "avisos_telefono";
        return "avisos_" + evento;
    }

    public static boolean silencioActivo(Context c) {
        return p(c).getBoolean("silencio_activo", false);
    }

    public static void setSilencioActivo(Context c, boolean v) {
        p(c).edit().putBoolean("silencio_activo", v).apply();
    }

    public static int silencioInicio(Context c) {
        return p(c).getInt("silencio_inicio", 23 * 60);
    }

    public static void setSilencioInicio(Context c, int v) {
        p(c).edit().putInt("silencio_inicio", v).apply();
    }

    public static int silencioFin(Context c) {
        return p(c).getInt("silencio_fin", 7 * 60);
    }

    public static void setSilencioFin(Context c, int v) {
        p(c).edit().putInt("silencio_fin", v).apply();
    }

    public static boolean resumenActivo(Context c) {
        return p(c).getBoolean("resumen_activo", true);
    }

    public static void setResumenActivo(Context c, boolean v) {
        p(c).edit().putBoolean("resumen_activo", v).apply();
    }











    public static boolean bloqueoActivo(Context c) {
        return p(c).getBoolean("bloqueo", false);
    }

    public static void setBloqueoActivo(Context c, boolean v) {
        p(c).edit().putBoolean("bloqueo", v).apply();
    }

    public static boolean tienePin(Context c) {
        return !p(c).getString("pin_hash", "").isEmpty();
    }

    public static void setPin(Context c, String pin) {
        byte[] sal = new byte[16];
        new SecureRandom().nextBytes(sal);
        String salt = hex(sal);
        String hash = sha256(salt + ":" + pin);
        p(c).edit().putString("pin_salt", salt).putString("pin_hash", hash).apply();
    }

    public static boolean verificarPin(Context c, String pin) {
        String salt = p(c).getString("pin_salt", "");
        String hash = p(c).getString("pin_hash", "");
        if (salt.isEmpty() || hash.isEmpty()) return false;
        return hash.equals(sha256(salt + ":" + pin));
    }

    private static String sha256(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return hex(md.digest(s.getBytes("UTF-8")));
        } catch (Exception e) {
            return "";
        }
    }

    private static String hex(byte[] bytes) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < bytes.length; i++) {
            String h = Integer.toHexString(bytes[i] & 0xff);
            if (h.length() == 1) sb.append('0');
            sb.append(h);
        }
        return sb.toString();
    }

    public static boolean enSilencio(Context c) {
        if (!silencioActivo(c)) return false;
        Calendar cal = Calendar.getInstance();
        int ahora = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
        int ini = silencioInicio(c);
        int fin = silencioFin(c);
        if (ini == fin) return false;
        if (ini < fin) return ahora >= ini && ahora < fin;
        return ahora >= ini || ahora < fin;
    }



    public static String hora(int minutos) {
        int h = minutos / 60;
        int m = minutos % 60;
        return String.format("%02d:%02d", h, m);
    }
}
