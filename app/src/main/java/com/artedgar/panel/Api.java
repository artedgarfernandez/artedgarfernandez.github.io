package com.artedgar.panel;

import android.webkit.CookieManager;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public final class Api {
    public static final String BASE = "https://panel-trafico.artedgarfernandez.workers.dev/";
    private static final int TIMEOUT = 15000;

    public static final class Error extends Exception {
        public final int code;
        public Error(int code, String message) {
            super(message);
            this.code = code;
        }
        public boolean sinSesion() {
            return code == 401;
        }
    }

    private Api() { }

    public static JSONObject getJson(String ruta) throws Exception {
        return request("GET", ruta, null);
    }

    public static JSONObject postJson(String ruta, String body) throws Exception {
        return request("POST", ruta, body);
    }

    public static String cookie() {
        try {
            return CookieManager.getInstance().getCookie(BASE);
        } catch (Exception e) {
            return null;
        }
    }

    private static JSONObject request(String metodo, String ruta, String body) throws Exception {
        HttpURLConnection c = null;
        try {
            String limpia = ruta.startsWith("/") ? ruta.substring(1) : ruta;
            c = (HttpURLConnection) new URL(BASE + limpia).openConnection();
            c.setRequestMethod(metodo);
            c.setConnectTimeout(TIMEOUT);
            c.setReadTimeout(TIMEOUT);
            c.setRequestProperty("Accept", "application/json");
            String cookie = cookie();
            if (cookie != null && !cookie.isEmpty()) c.setRequestProperty("Cookie", cookie);
            if (body != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                OutputStream os = c.getOutputStream();
                os.write(body.getBytes("UTF-8"));
                os.close();
            }
            int code = c.getResponseCode();
            InputStream is = code >= 200 && code < 300 ? c.getInputStream() : c.getErrorStream();
            StringBuilder sb = new StringBuilder();
            if (is != null) {
                BufferedReader r = new BufferedReader(new InputStreamReader(is, "UTF-8"));
                String linea;
                while ((linea = r.readLine()) != null) sb.append(linea);
                r.close();
            }
            if (code < 200 || code >= 300) throw new Error(code, "HTTP " + code);
            return new JSONObject(sb.toString());
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
