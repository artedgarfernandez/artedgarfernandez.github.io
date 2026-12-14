package com.artedgar.panel;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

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

        LinearLayout item = new LinearLayout(a);
        item.setOrientation(LinearLayout.VERTICAL);
        item.setGravity(Gravity.CENTER_HORIZONTAL);
        item.setContentDescription(texto);
        item.setClickable(true);
        item.setFocusable(true);

        ImageView iv = new ImageView(a);
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(Ui.SUPERFICIE);
        bg.setStroke(Ui.dp(a, 1), sel ? Ui.ACENTO : Ui.BORDE);
        iv.setBackground(bg);
        iv.setImageResource(icono);
        iv.setColorFilter(sel ? Ui.ACENTO : Ui.TEXTO);
        iv.setPadding(Ui.dp(a, 12), Ui.dp(a, 12), Ui.dp(a, 12), Ui.dp(a, 12));
        iv.setLayoutParams(new LinearLayout.LayoutParams(Ui.dp(a, 46), Ui.dp(a, 46)));
        item.addView(iv);

        TextView tv = new TextView(a);
        tv.setText(texto);
        tv.setTextSize(10);
        tv.setTextColor(sel ? Ui.ACENTO : Ui.SUAVE);
        tv.setTypeface(Ui.texto(a));
        tv.setGravity(Gravity.CENTER);
        tv.setPadding(0, Ui.dp(a, 3), 0, 0);
        item.addView(tv);

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(Ui.dp(a, 4), 0, Ui.dp(a, 4), 0);
        item.setLayoutParams(lp);

        item.setOnClickListener(new View.OnClickListener() {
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
        barra.addView(item);
    }

}
