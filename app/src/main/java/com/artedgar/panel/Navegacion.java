package com.artedgar.panel;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;

public final class Navegacion {
    private Navegacion() { }

    public static LinearLayout crear(final Activity a, String activo) {
        LinearLayout barra = new LinearLayout(a);
        barra.setOrientation(LinearLayout.HORIZONTAL);
        barra.setBackgroundColor(Color.TRANSPARENT);
        barra.setGravity(Gravity.CENTER);
        barra.setContentDescription("Acciones y navegación");
        barra.setPadding(0, Ui.dp(a, 6), 0, Ui.dp(a, 10));

        add(barra, a, R.drawable.ic_panel, "Panel", "panel", activo);
        add(barra, a, R.drawable.ic_history, "Historial", "historial", activo);
        add(barra, a, R.drawable.ic_settings, "Ajustes", "ajustes", activo);
        add(barra, a, R.drawable.ic_refresh, "Refrescar", "refrescar", activo);
        add(barra, a, R.drawable.ic_up, "Volver arriba", "subir", activo);
        return barra;
    }

    private static void add(LinearLayout barra, final Activity a, int icono, String texto, final String id, String activo) {
        boolean sel = id.equals(activo);
        ImageView iv = new ImageView(a);

        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(Ui.SUPERFICIE);
        bg.setStroke(Ui.dp(a, 1), sel ? Ui.ACENTO : Ui.BORDE);
        iv.setBackground(bg);

        iv.setImageResource(icono);
        iv.setColorFilter(sel ? Ui.ACENTO : Ui.TEXTO);
        iv.setPadding(Ui.dp(a, 12), Ui.dp(a, 12), Ui.dp(a, 12), Ui.dp(a, 12));
        iv.setContentDescription(texto);
        iv.setClickable(true);
        iv.setFocusable(true);

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(Ui.dp(a, 46), Ui.dp(a, 46));
        lp.setMargins(Ui.dp(a, 5), 0, Ui.dp(a, 5), 0);
        iv.setLayoutParams(lp);

        iv.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (id.equals("panel")) {
                    if (!(a instanceof MainActivity)) a.startActivity(new Intent(a, MainActivity.class));
                } else if (id.equals("historial")) {
                    if (!(a instanceof HistorialActivity)) a.startActivity(new Intent(a, HistorialActivity.class));
                } else if (id.equals("ajustes")) {
                    if (!(a instanceof SettingsActivity)) a.startActivity(new Intent(a, SettingsActivity.class));
                } else if (id.equals("refrescar")) {
                    if (a instanceof MainActivity) ((MainActivity) a).refrescarPanel();
                    else if (a instanceof HistorialActivity) ((HistorialActivity) a).refrescarLista();
                    else if (a instanceof SettingsActivity) ((SettingsActivity) a).refrescarAjustes();
                } else if (id.equals("subir")) {
                    if (a instanceof MainActivity) ((MainActivity) a).subirPanel();
                    else if (a instanceof HistorialActivity) ((HistorialActivity) a).subirLista();
                    else if (a instanceof SettingsActivity) ((SettingsActivity) a).subirAjustes();
                }
            }
        });
        barra.addView(iv);
    }
}
