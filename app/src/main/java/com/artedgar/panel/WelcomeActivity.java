package com.artedgar.panel;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class WelcomeActivity extends Activity {
    private static final String[][] PAGINAS = {
        {"Tu tráfico, claro", "Visitantes, sesiones, meta y conversión en una sola pantalla. Sin ruido y sin buscar entre tarjetas."},
        {"Avisos que importan", "Cuando alguien abra una obra o pulse WhatsApp te llega un push, aunque la app esté cerrada."},
        {"Empieza en el panel", "El panel es privado. Inicia sesión una vez; la app recordará tu sesión y te llevará a Hoy."}
    };

    private int paso = 0;
    private LinearLayout contenido;
    private LinearLayout indicadores;
    private View[] puntosVista;
    private TextView titulo;
    private TextView cuerpo;
    private Button siguiente;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Ui.aplicarTema(this);

        LinearLayout raiz = new LinearLayout(this);
        raiz.setOrientation(LinearLayout.VERTICAL);
        raiz.setBackgroundColor(Ui.FONDO);
        raiz.setPadding(dp(24), dp(24), dp(24), dp(24));
        raiz.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                v.setPadding(insets.getSystemWindowInsetLeft() + dp(24), insets.getSystemWindowInsetTop() + dp(24),
                        insets.getSystemWindowInsetRight() + dp(24), insets.getSystemWindowInsetBottom() + dp(24));
                return insets;
            }
        });

        TextView marca = new TextView(this);
        marca.setText("TRÁFICO WEB");
        marca.setTextColor(Ui.ACENTO);
        marca.setTextSize(11);
        marca.setLetterSpacing(0.18f);
        marca.setTypeface(Ui.texto(this));
        raiz.addView(marca);

        contenido = new LinearLayout(this);
        contenido.setOrientation(LinearLayout.VERTICAL);
        contenido.setGravity(Gravity.CENTER_VERTICAL);
        contenido.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        raiz.addView(contenido);

        View linea = new View(this);
        linea.setBackgroundColor(Ui.ACENTO);
        LinearLayout.LayoutParams lpLinea = new LinearLayout.LayoutParams(dp(48), dp(3));
        lpLinea.setMargins(0, dp(6), 0, dp(16));
        contenido.addView(linea, lpLinea);

        titulo = new TextView(this);
        titulo.setTextColor(Ui.TEXTO);
        titulo.setTextSize(30);
        titulo.setTypeface(Ui.titulo(this));
        titulo.setLineSpacing(dp(2), 1f);
        contenido.addView(titulo);

        cuerpo = new TextView(this);
        cuerpo.setTextColor(Ui.SUAVE);
        cuerpo.setTextSize(15);
        cuerpo.setTypeface(Ui.texto(this));
        cuerpo.setLineSpacing(dp(5), 1f);
        cuerpo.setPadding(0, dp(14), 0, 0);
        contenido.addView(cuerpo);

        indicadores = new LinearLayout(this);
        indicadores.setOrientation(LinearLayout.HORIZONTAL);
        indicadores.setGravity(Gravity.CENTER);
        indicadores.setContentDescription("Paso 1 de 3");
        indicadores.setPadding(0, dp(18), 0, dp(12));
        puntosVista = new View[PAGINAS.length];
        for (int i = 0; i < PAGINAS.length; i++) {
            View p = new View(this);
            LinearLayout.LayoutParams lpP = new LinearLayout.LayoutParams(dp(i == 0 ? 22 : 8), dp(8));
            lpP.setMargins(dp(3), 0, dp(3), 0);
            p.setLayoutParams(lpP);
            puntosVista[i] = p;
            indicadores.addView(p);
        }
        raiz.addView(indicadores);

        siguiente = new Button(this);
        siguiente.setText("Siguiente");
        siguiente.setAllCaps(false);
        siguiente.setTextColor(Color.WHITE);
        siguiente.setTextSize(15);
        siguiente.setBackground(Ui.fondo(Ui.ACENTO_OSCURO, dp(12)));
        siguiente.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (paso < PAGINAS.length - 1) {
                    paso++;
                    mostrar();
                } else {
                    terminar();
                }
            }
        });
        raiz.addView(siguiente, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(50)));

        Button saltar = new Button(this);
        saltar.setText("Saltar introducción");
        saltar.setAllCaps(false);
        saltar.setTextColor(Ui.SUAVE);
        saltar.setTextSize(13);
        saltar.setBackgroundColor(Color.TRANSPARENT);
        saltar.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                terminar();
            }
        });
        raiz.addView(saltar, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(44)));

        setContentView(raiz);
        mostrar();
    }

    private void mostrar() {
        titulo.setText(PAGINAS[paso][0]);
        cuerpo.setText(PAGINAS[paso][1]);
        for (int i = 0; i < puntosVista.length; i++) {
            View p = puntosVista[i];
            LinearLayout.LayoutParams lpP = new LinearLayout.LayoutParams(dp(i == paso ? 22 : 8), dp(8));
            lpP.setMargins(dp(3), 0, dp(3), 0);
            p.setLayoutParams(lpP);
            p.setBackground(Ui.fondo(i == paso ? Ui.ACENTO : Ui.SUAVE, dp(4)));
            p.setAlpha(i == paso ? 1f : 0.35f);
        }
        indicadores.setContentDescription("Paso " + (paso + 1) + " de " + PAGINAS.length);
        siguiente.setText(paso == PAGINAS.length - 1 ? "Empezar" : "Siguiente");
    }

    private void terminar() {
        Ajustes.setOnboardingVisto(this, true);
        if (Build.VERSION.SDK_INT >= 33) {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
        }
        startActivity(new Intent(this, MainActivity.class));
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out);
        finish();
    }

    private int dp(int v) {
        return Ui.dp(this, v);
    }
}
