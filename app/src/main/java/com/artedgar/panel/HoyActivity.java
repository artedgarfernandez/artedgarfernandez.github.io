package com.artedgar.panel;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.google.android.material.appbar.MaterialToolbar;
import com.google.android.material.bottomnavigation.BottomNavigationView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class HoyActivity extends Activity {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private TextView estado;
    private LinearLayout kpis;
    private TextView ahoraNum;
    private LinearLayout ahoraLista;
    private Button reintentar;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Ui.aplicarTema(this);

        LinearLayout cont = new LinearLayout(this);
        cont.setOrientation(LinearLayout.VERTICAL);
        cont.setBackgroundColor(Ui.FONDO);
        cont.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
                return insets;
            }
        });

        MaterialToolbar barra = new MaterialToolbar(this);
        barra.setBackgroundColor(Ui.FONDO);
        barra.setTitle("Hoy");
        barra.setTitleTextColor(Ui.TEXTO);
        barra.inflateMenu(R.menu.menu_main);
        barra.setOnMenuItemClickListener(item -> {
            if (item.getItemId() == R.id.accion_refrescar) { cargar(); return true; }
            if (item.getItemId() == R.id.accion_compartir) { compartir(); return true; }
            return false;
        });
        cont.addView(barra, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(56)));

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Ui.FONDO);
        LinearLayout raiz = new LinearLayout(this);
        raiz.setOrientation(LinearLayout.VERTICAL);
        raiz.setPadding(dp(16), dp(12), dp(16), dp(24));
        scroll.addView(raiz);

        estado = new TextView(this);
        estado.setTextColor(Ui.SUAVE);
        estado.setTextSize(12);
        estado.setTypeface(Ui.texto(this));
        estado.setText("Cargando…");
        raiz.addView(estado);

        reintentar = new Button(this);
        reintentar.setText("Reintentar");
        reintentar.setAllCaps(false);
        reintentar.setTextColor(Color.WHITE);
        reintentar.setBackground(Ui.fondo(Ui.ACENTO_OSCURO, dp(10)));
        reintentar.setVisibility(View.GONE);
        reintentar.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { cargar(); }
        });
        LinearLayout.LayoutParams lpr = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lpr.topMargin = dp(8);
        raiz.addView(reintentar, lpr);

        kpis = new LinearLayout(this);
        kpis.setOrientation(LinearLayout.VERTICAL);
        kpis.setPadding(0, dp(10), 0, 0);
        raiz.addView(kpis);

        LinearLayout cardAhora = tarjeta(raiz, "Ahora mismo");
        ahoraNum = new TextView(this);
        ahoraNum.setText("—");
        ahoraNum.setContentDescription("Usuarios activos ahora");
        ahoraNum.setTextColor(Ui.TEXTO);
        ahoraNum.setTextSize(30);
        ahoraNum.setTypeface(Ui.titulo(this));
        cardAhora.addView(ahoraNum);
        ahoraLista = new LinearLayout(this);
        ahoraLista.setOrientation(LinearLayout.VERTICAL);
        ahoraLista.setPadding(0, dp(6), 0, 0);
        cardAhora.addView(ahoraLista);

        LinearLayout cardAcciones = tarjeta(raiz, "Acciones");
        boton(cardAcciones, "Abrir panel", new View.OnClickListener() {
            @Override public void onClick(View v) { startActivity(new Intent(HoyActivity.this, MainActivity.class)); }
        });
        boton(cardAcciones, "Compartir", new View.OnClickListener() {
            @Override public void onClick(View v) { compartir(); }
        });
        boton(cardAcciones, "Ajustes", new View.OnClickListener() {
            @Override public void onClick(View v) { startActivity(new Intent(HoyActivity.this, SettingsActivity.class)); }
        });

        cont.addView(scroll, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        BottomNavigationView nav = Navegacion.crear(this, R.id.nav_hoy);
        nav.setBackgroundColor(Ui.SUPERFICIE);
        cont.addView(nav, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(64)));

        setContentView(cont);
    }

    @Override
    protected void onResume() {
        super.onResume();
        cargar();
    }

    private void cargar() {
        estado.setText("Cargando…");
        if (reintentar != null) reintentar.setVisibility(View.GONE);
        kpis.removeAllViews();
        addRow(kpi("Visitantes", "—", "hoy"), kpi("Sesiones", "—", "hoy"));
        addRow(kpi("Meta", "—", "hoy"), kpi("Conversión", "—", "de visitas"));
        new Thread(() -> {
            try {
                JSONObject data = api("/api/data?days=1");
                JSONObject goal = api("/api/goal");
                JSONObject real = api("/api/realtime");
                ui.post(() -> pintar(data, goal, real));
            } catch (Exception e) {
                ui.post(() -> {
                    estado.setText("No se pudo cargar. Revisa tu conexión o abre el panel para iniciar sesión.");
                    if (reintentar != null) reintentar.setVisibility(View.VISIBLE);
                });
            }
        }).start();
    }

    private JSONObject api(String ruta) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(PanelWatch.BASE + ruta).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        c.setRequestProperty("Accept", "application/json");
        String cookie = CookieManager.getInstance().getCookie(PanelWatch.BASE);
        if (cookie != null) c.setRequestProperty("Cookie", cookie);
        int code = c.getResponseCode();
        if (code != 200) {
            c.disconnect();
            throw new Exception("HTTP " + code);
        }
        BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = r.readLine()) != null) sb.append(line);
        r.close();
        c.disconnect();
        return new JSONObject(sb.toString());
    }

    private void pintar(JSONObject data, JSONObject goal, JSONObject real) {
        JSONObject s = data.optJSONObject("summary");
        if (s == null) s = new JSONObject();
        int usuarios = s.optInt("activeUsers");
        int sesiones = s.optInt("sessions");
        String meta = goal.optString("evento", "whatsapp_click");
        JSONArray evs = data.optJSONArray("events");
        int metaCount = 0;
        int vistas = 0;
        if (evs != null) {
            for (int i = 0; i < evs.length(); i++) {
                JSONObject e = evs.optJSONObject(i);
                if (e == null) continue;
                String nombre = e.optString("name");
                int count = e.optInt("count");
                if ("page_view".equals(nombre)) vistas = count;
                if (meta.equals(nombre)) metaCount = count;
            }
        }
        double conv = vistas > 0 ? metaCount * 100.0 / vistas : 0;
        estado.setText("Actualizado " + new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date()) + " · hoy");

        kpis.removeAllViews();
        addRow(kpi("Visitantes", String.valueOf(usuarios), "hoy"), kpi("Sesiones", String.valueOf(sesiones), "hoy"));
        addRow(kpi("Meta · " + nombre(meta), String.valueOf(metaCount), "hoy"),
                kpi("Conversión", String.format(Locale.getDefault(), "%.1f%%", conv), "de visitas"));

        ahoraNum.setText(String.valueOf(real.optInt("activeUsers")));
        ahoraLista.removeAllViews();
        JSONArray pages = real.optJSONArray("pages");
        if (pages == null || pages.length() == 0) {
            TextView t = new TextView(this);
            t.setText("Sin usuarios activos ahora.");
            t.setTextColor(Ui.SUAVE);
            t.setTextSize(12);
            t.setTypeface(Ui.texto(this));
            ahoraLista.addView(t);
        } else {
            for (int i = 0; i < pages.length(); i++) {
                JSONObject p = pages.optJSONObject(i);
                if (p == null) continue;
                TextView t = new TextView(this);
                t.setText("· " + p.optString("page") + "   " + p.optInt("users"));
                t.setTextColor(Ui.SUAVE);
                t.setTextSize(12);
                t.setTypeface(Ui.texto(this));
                t.setPadding(0, dp(2), 0, dp(2));
                ahoraLista.addView(t);
            }
        }
    }

    private String nombre(String n) {
        if ("whatsapp_click".equals(n)) return "WhatsApp";
        if ("email_click".equals(n)) return "Correo";
        if ("telefono_click".equals(n)) return "Teléfono";
        if ("obra_abierta".equals(n)) return "Obras";
        if ("page_view".equals(n)) return "Visitas";
        return n;
    }

    private void addRow(View a, View b) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(8);
        row.setLayoutParams(lp);
        LinearLayout.LayoutParams half = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        half.rightMargin = dp(4);
        row.addView(a, half);
        LinearLayout.LayoutParams half2 = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        half2.leftMargin = dp(4);
        row.addView(b, half2);
        kpis.addView(row);
    }

    private View kpi(String label, String value, String sub) {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setPadding(dp(12), dp(11), dp(12), dp(11));
        c.setBackground(Ui.fondo(Ui.TARJETA, dp(14)));
        c.setContentDescription(label + ": " + value + (sub == null || sub.isEmpty() ? "" : ", " + sub));
        TextView l = new TextView(this);
        l.setText(label);
        l.setTextColor(Ui.SUAVE);
        l.setTextSize(10);
        l.setTypeface(Ui.texto(this));
        c.addView(l);
        TextView v = new TextView(this);
        v.setText(value);
        v.setTextColor(Ui.TEXTO);
        v.setTextSize(22);
        v.setTypeface(Ui.titulo(this));
        c.addView(v);
        TextView s = new TextView(this);
        s.setText(sub);
        s.setTextColor(Ui.SUAVE);
        s.setTextSize(10);
        s.setTypeface(Ui.texto(this));
        c.addView(s);
        return c;
    }

    private LinearLayout tarjeta(LinearLayout padre, String titulo) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        card.setBackground(Ui.fondo(Ui.TARJETA, dp(16)));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(12);
        card.setLayoutParams(lp);
        TextView t = new TextView(this);
        t.setText(titulo.toUpperCase());
        t.setTextColor(Ui.SUAVE);
        t.setTextSize(10);
        t.setLetterSpacing(0.1f);
        card.addView(t);
        padre.addView(card);
        return card;
    }

    private void boton(LinearLayout card, String texto, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(texto);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setBackground(Ui.fondo(Ui.ACENTO_OSCURO, dp(10)));
        b.setOnClickListener(l);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(8);
        card.addView(b, lp);
    }

    private void compartir() {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TEXT, "Portafolio de Edgar Fernández · https://artedgarfernandez.github.io/");
        startActivity(Intent.createChooser(i, "Compartir portafolio"));
    }

    private int dp(int v) {
        return Ui.dp(this, v);
    }
}
