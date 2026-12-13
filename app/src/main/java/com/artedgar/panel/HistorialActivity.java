package com.artedgar.panel;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.DateFormat;
import java.util.Date;

public class HistorialActivity extends Activity {
    private static int FONDO = Ui.FONDO;
    private static int TARJETA = Ui.TARJETA;
    private static int BORDE = Ui.BORDE;
    private static int TEXTO = Ui.TEXTO;
    private static int SUAVE = Ui.SUAVE;
    private static int ACENTO = Ui.ACENTO;

    private LinearLayout lista;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Ui.aplicarTema(this);
        FONDO = Ui.FONDO; TARJETA = Ui.TARJETA; BORDE = Ui.BORDE;
        TEXTO = Ui.TEXTO; SUAVE = Ui.SUAVE; ACENTO = Ui.ACENTO;

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(FONDO);
        LinearLayout raiz = new LinearLayout(this);
        raiz.setOrientation(LinearLayout.VERTICAL);
        raiz.setPadding(dp(20), dp(24), dp(20), dp(32));
        scroll.addView(raiz);

        LinearLayout cabecera = new LinearLayout(this);
        cabecera.setOrientation(LinearLayout.HORIZONTAL);
        cabecera.setGravity(Gravity.CENTER_VERTICAL);

        TextView atras = new TextView(this);
        atras.setText("‹");
        atras.setTextColor(ACENTO);
        atras.setTextSize(30);
        atras.setGravity(Gravity.CENTER);
        atras.setMinWidth(dp(48));
        atras.setMinHeight(dp(48));
        atras.setPadding(0, 0, dp(8), 0);
        atras.setContentDescription("Volver");
        atras.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        });
        cabecera.addView(atras);

        TextView titulo = new TextView(this);
        titulo.setText("Historial");
        titulo.setTextColor(TEXTO);
        titulo.setTextSize(26);
        titulo.setTypeface(Ui.titulo(this));
        titulo.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        cabecera.addView(titulo);

        Button vaciar = new Button(this);
        vaciar.setText("Vaciar");
        vaciar.setAllCaps(false);
        vaciar.setTextColor(ACENTO);
        vaciar.setTextSize(13);
        vaciar.setBackgroundColor(Color.TRANSPARENT);
        vaciar.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                new AlertDialog.Builder(HistorialActivity.this)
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
        });
        cabecera.addView(vaciar);
        raiz.addView(cabecera);

        TextView sub = new TextView(this);
        sub.setText("Últimos avisos recibidos");
        sub.setTextColor(SUAVE);
        sub.setTextSize(12);
        sub.setPadding(0, dp(2), 0, dp(16));
        raiz.addView(sub);

        lista = new LinearLayout(this);
        lista.setOrientation(LinearLayout.VERTICAL);
        raiz.addView(lista);

        setContentView(scroll);
        pintar();
    }

    private void pintar() {
        lista.removeAllViews();
        JSONArray arr = Historial.lista(this);

        if (arr.length() == 0) {
            TextView vacio = new TextView(this);
            vacio.setText("Todavía no hay avisos.\nCuando llegue uno, aparecerá aquí.");
            vacio.setTextColor(SUAVE);
            vacio.setTextSize(13);
            vacio.setGravity(Gravity.CENTER);
            vacio.setPadding(0, dp(40), 0, dp(40));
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
        bg.setCornerRadius(dp(14));
        bg.setStroke(dp(1), BORDE);
        card.setBackground(bg);
        card.setPadding(dp(16), dp(12), dp(16), dp(12));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, 0, 0, dp(10));
        card.setLayoutParams(lp);

        TextView hora = new TextView(this);
        hora.setText(DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT)
                .format(new Date(t)));
        hora.setTextColor(SUAVE);
        hora.setTextSize(10);
        card.addView(hora);

        TextView t1 = new TextView(this);
        t1.setText(titulo);
        t1.setTextColor(TEXTO);
        t1.setTextSize(14);
        t1.setTypeface(Typeface.DEFAULT_BOLD);
        t1.setPadding(0, dp(3), 0, 0);
        card.addView(t1);

        TextView t2 = new TextView(this);
        t2.setText(texto);
        t2.setTextColor(Color.parseColor("#d2d2d2"));
        t2.setTextSize(13);
        t2.setLineSpacing(dp(2), 1f);
        t2.setPadding(0, dp(3), 0, 0);
        card.addView(t2);

        return card;
    }

    private int dp(int v) {
        return (int) (getResources().getDisplayMetrics().density * v);
    }
}
