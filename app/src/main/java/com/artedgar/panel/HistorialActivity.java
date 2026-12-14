package com.artedgar.panel;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;


import org.json.JSONArray;
import org.json.JSONObject;

import java.text.DateFormat;
import java.util.Date;

public class HistorialActivity extends Activity {
    private static int FONDO, TARJETA, BORDE, TEXTO, SUAVE, ACENTO;

    private LinearLayout lista;
    private ScrollView scroll;
    private LinearLayout nav;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Ui.aplicarTema(this);
        FONDO = Ui.FONDO; TARJETA = Ui.TARJETA; BORDE = Ui.BORDE;
        TEXTO = Ui.TEXTO; SUAVE = Ui.SUAVE; ACENTO = Ui.ACENTO;

        LinearLayout cont = new LinearLayout(this);
        cont.setOrientation(LinearLayout.VERTICAL);
        cont.setBackgroundColor(FONDO);
        cont.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int fondo = Ui.aplicarInsets(v, insets);
                if (nav != null) nav.setTranslationY(-(fondo + dp(8)));
                return insets;
            }
        });

        scroll = new ScrollView(this);
        scroll.setBackgroundColor(FONDO);
        LinearLayout raiz = new LinearLayout(this);
        raiz.setOrientation(LinearLayout.VERTICAL);
        raiz.setPadding(dp(16), dp(8), dp(16), dp(150));
        scroll.addView(raiz);

        LinearLayout cabecera = new LinearLayout(this);
        cabecera.setOrientation(LinearLayout.HORIZONTAL);
        cabecera.setGravity(Gravity.CENTER_VERTICAL);

        TextView titulo = new TextView(this);
        titulo.setText("Historial");
        titulo.setTextColor(TEXTO);
        titulo.setTextSize(26);
        titulo.setTypeface(Ui.titulo(this));
        titulo.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        cabecera.addView(titulo);

        TextView vaciar = new TextView(this);
        vaciar.setText("Vaciar");
        vaciar.setTextColor(ACENTO);
        vaciar.setTextSize(12);
        vaciar.setTypeface(Ui.texto(this));
        vaciar.setPadding(dp(12), dp(12), 0, dp(12));
        vaciar.setContentDescription("Vaciar historial");
        vaciar.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { confirmarVaciar(); }
        });
        cabecera.addView(vaciar);
        raiz.addView(cabecera);

        lista = new LinearLayout(this);
        lista.setOrientation(LinearLayout.VERTICAL);
        raiz.addView(lista);

        FrameLayout area = new FrameLayout(this);
        area.addView(scroll, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        nav = Navegacion.crear(this, "historial");
        FrameLayout.LayoutParams lpNav = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM);
        lpNav.leftMargin = dp(12);
        lpNav.rightMargin = dp(12);
        area.addView(nav, lpNav);
        cont.addView(area, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        setContentView(cont);
        pintar();
    }

    public void refrescarLista() {
        pintar();
    }

    public void subirLista() {
        if (scroll != null) scroll.smoothScrollTo(0, 0);
    }

    private void confirmarVaciar() {
        new AlertDialog.Builder(this)
                .setTitle("Vaciar historial")
                .setMessage("¿Borrar todos los avisos guardados?")
                .setPositiveButton("Vaciar", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        Historial.vaciar(HistorialActivity.this);
                        pintar();
                    }
                })
                .setNegativeButton("Cancelar", null)
                .show();
    }

    private void pintar() {
        lista.removeAllViews();
        JSONArray arr = Historial.lista(this);

        if (arr.length() == 0) {
            LinearLayout vacio = new LinearLayout(this);
            vacio.setOrientation(LinearLayout.VERTICAL);
            vacio.setGravity(Gravity.CENTER);
            vacio.setPadding(dp(24), dp(64), dp(24), dp(64));

            TextView titulo = new TextView(this);
            titulo.setText("Sin avisos todavía");
            titulo.setTextColor(TEXTO);
            titulo.setTextSize(18);
            titulo.setTypeface(Ui.titulo(this));
            titulo.setGravity(Gravity.CENTER);
            vacio.addView(titulo);

            TextView sub = new TextView(this);
            sub.setText("Cuando llegue una visita, una obra abierta o un clic de WhatsApp, aparecerá aquí.");
            sub.setTextColor(SUAVE);
            sub.setTextSize(13);
            sub.setTypeface(Ui.texto(this));
            sub.setGravity(Gravity.CENTER);
            sub.setLineSpacing(dp(3), 1f);
            sub.setPadding(0, dp(8), 0, 0);
            vacio.addView(sub);

            lista.addView(vacio);
            return;
        }

        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            lista.addView(tarjeta(o.optLong("t"), o.optString("titulo"), o.optString("texto")));
        }
    }

    private View tarjeta(long t, String titulo, String texto) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(TARJETA);
        bg.setCornerRadius(dp(16));
        bg.setStroke(dp(1), BORDE);
        card.setBackground(bg);
        card.setPadding(dp(16), dp(12), dp(16), dp(14));
        card.setContentDescription(titulo + ". " + texto);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, 0, 0, dp(10));
        card.setLayoutParams(lp);

        TextView hora = new TextView(this);
        hora.setText(DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT)
                .format(new Date(t)));
        hora.setTextColor(SUAVE);
        hora.setTextSize(10);
        hora.setTypeface(Ui.texto(this));
        card.addView(hora);

        TextView t1 = new TextView(this);
        t1.setText(titulo);
        t1.setTextColor(TEXTO);
        t1.setTextSize(15);
        t1.setTypeface(Ui.titulo(this));
        t1.setPadding(0, dp(4), 0, 0);
        card.addView(t1);

        TextView t2 = new TextView(this);
        t2.setText(texto);
        t2.setTextColor(SUAVE);
        t2.setTextSize(13);
        t2.setTypeface(Ui.texto(this));
        t2.setLineSpacing(dp(2), 1f);
        t2.setPadding(0, dp(4), 0, 0);
        card.addView(t2);

        return card;
    }

    private int dp(int v) {
        return Ui.dp(this, v);
    }
}
