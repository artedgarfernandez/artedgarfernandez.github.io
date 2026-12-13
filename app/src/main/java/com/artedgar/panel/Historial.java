package com.artedgar.panel;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

public final class Historial {
    private static final String PREFS = "panel_historial";
    private static final int MAX = 100;

    private Historial() { }

    public static void agregar(Context c, String titulo, String texto) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray anterior = new JSONArray(p.getString("items", "[]"));
            JSONArray nuevo = new JSONArray();
            JSONObject o = new JSONObject();
            o.put("t", System.currentTimeMillis());
            o.put("titulo", titulo);
            o.put("texto", texto);
            nuevo.put(o);
            for (int i = 0; i < anterior.length() && i < MAX - 1; i++) {
                nuevo.put(anterior.get(i));
            }
            p.edit().putString("items", nuevo.toString()).apply();
        } catch (Exception e) {
            p.edit().putString("items", "[]").apply();
        }
    }

    public static JSONArray lista(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            return new JSONArray(p.getString("items", "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    public static void vaciar(Context c) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("items", "[]").apply();
    }
}
