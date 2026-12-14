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
        boolean claro = Ui.esClaro(a);
        int arriba = claro ? Color.argb(198, 255, 255, 255) : Color.argb(186, 16, 16, 16);
        int abajo = claro ? Color.argb(235, 255, 255, 255) : Color.argb(228, 16, 16, 16);
        int borde = claro ? Color.argb(38, 0, 0, 0) : Color.argb(60, 255, 255, 255);
        GradientDrawable glass = new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM, new int[]{arriba, abajo});
        glass.setCornerRadius(Ui.dp(a, 26));
        glass.setStroke(Ui.dp(a, 1), borde);
        barra.setBackground(glass);
        barra.setElevation(Ui.dp(a, 10));
        barra.setGravity(Gravity.CENTER);
        barra.setContentDescription("Acciones y navegación");
        barra.setPadding(Ui.dp(a, 8), Ui.dp(a, 6), Ui.dp(a, 8), Ui.dp(a, 8));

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
        tv.setTextColor(sel ? Ui.ACENTO : Ui.TEXTO);
        tv.setTypeface(Ui.texto(a));
        tv.setGravity(Gravity.CENTER);
        tv.setPadding(0, Ui.dp(a, 3), 0, 0);
        item.addView(tv);

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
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
