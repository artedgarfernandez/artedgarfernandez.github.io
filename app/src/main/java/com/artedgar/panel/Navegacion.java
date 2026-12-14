package com.artedgar.panel;

import android.app.Activity;
import android.content.Intent;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

public final class Navegacion {
    private Navegacion() { }

    public static LinearLayout crear(final Activity a, String activo) {
        LinearLayout barra = new LinearLayout(a);
        barra.setOrientation(LinearLayout.HORIZONTAL);
        barra.setBackgroundColor(Ui.SUPERFICIE);
        barra.setGravity(Gravity.CENTER_VERTICAL);
        barra.setContentDescription("Navegación principal");
        add(barra, a, R.drawable.ic_home, "Hoy", "hoy", activo);
        add(barra, a, R.drawable.ic_panel, "Panel", "panel", activo);
        add(barra, a, R.drawable.ic_history, "Historial", "historial", activo);
        add(barra, a, R.drawable.ic_settings, "Ajustes", "ajustes", activo);
        return barra;
    }

    private static void add(LinearLayout barra, final Activity a, int icono, String texto, final String id, String activo) {
        boolean sel = id.equals(activo);
        LinearLayout item = new LinearLayout(a);
        item.setOrientation(LinearLayout.VERTICAL);
        item.setGravity(Gravity.CENTER);
        item.setContentDescription(texto);
        item.setPadding(0, Ui.dp(a, 8), 0, Ui.dp(a, 8));

        ImageView iv = new ImageView(a);
        iv.setImageResource(icono);
        iv.setColorFilter(sel ? Ui.ACENTO : Ui.SUAVE);
        iv.setLayoutParams(new LinearLayout.LayoutParams(Ui.dp(a, 24), Ui.dp(a, 24)));
        item.addView(iv);

        TextView tv = new TextView(a);
        tv.setText(texto);
        tv.setTextSize(10);
        tv.setTextColor(sel ? Ui.ACENTO : Ui.SUAVE);
        tv.setTypeface(Ui.texto(a));
        tv.setGravity(Gravity.CENTER);
        tv.setPadding(0, Ui.dp(a, 2), 0, 0);
        item.addView(tv);

        item.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (id.equals("hoy")) {
                    if (!(a instanceof HoyActivity)) a.startActivity(new Intent(a, HoyActivity.class));
                } else if (id.equals("panel")) {
                    if (!(a instanceof MainActivity)) a.startActivity(new Intent(a, MainActivity.class));
                } else if (id.equals("historial")) {
                    if (!(a instanceof HistorialActivity)) a.startActivity(new Intent(a, HistorialActivity.class));
                } else if (id.equals("ajustes")) {
                    if (!(a instanceof SettingsActivity)) a.startActivity(new Intent(a, SettingsActivity.class));
                }
            }
        });
        barra.addView(item, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f));
    }
}
