package com.artedgar.panel;

import android.app.Activity;
import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.View;
import android.view.WindowInsets;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import androidx.core.content.res.ResourcesCompat;

public final class Ui {
    public static int FONDO = Color.parseColor("#050505");
    public static int SUPERFICIE = Color.parseColor("#101010");
    public static int TARJETA = Color.parseColor("#151515");
    public static int BORDE = Color.parseColor("#262626");
    public static int TEXTO = Color.parseColor("#f4f7fb");
    public static int SUAVE = Color.parseColor("#9aa4b2");
    public static int ACENTO = Color.parseColor("#4c8fd8");
    public static int ACENTO_OSCURO = Color.parseColor("#004d91");
    public static int EXITO = Color.parseColor("#1f8a55");
    public static int PELIGRO = Color.parseColor("#c0392b");

    private Ui() { }

    public static boolean esClaro(Context c) {
        String t = Ajustes.tema(c);
        if ("claro".equals(t)) return true;
        if ("oscuro".equals(t)) return false;
        int modo = c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return modo != Configuration.UI_MODE_NIGHT_YES;
    }

    public static void aplicarTema(Context c) {
        if (esClaro(c)) {
            FONDO = Color.parseColor("#F6F7F9");
            SUPERFICIE = Color.parseColor("#FFFFFF");
            TARJETA = Color.parseColor("#FFFFFF");
            BORDE = Color.parseColor("#E3E6EA");
            TEXTO = Color.parseColor("#0E1116");
            SUAVE = Color.parseColor("#5F6B7A");
            ACENTO = Color.parseColor("#0A5AA8");
            ACENTO_OSCURO = Color.parseColor("#0B63B8");
            EXITO = Color.parseColor("#1F8A55");
            PELIGRO = Color.parseColor("#C0392B");
        } else {
            FONDO = Color.parseColor("#050505");
            SUPERFICIE = Color.parseColor("#101010");
            TARJETA = Color.parseColor("#151515");
            BORDE = Color.parseColor("#262626");
            TEXTO = Color.parseColor("#f4f7fb");
            SUAVE = Color.parseColor("#9aa4b2");
            ACENTO = Color.parseColor("#4c8fd8");
            ACENTO_OSCURO = Color.parseColor("#004d91");
            EXITO = Color.parseColor("#1f8a55");
            PELIGRO = Color.parseColor("#c0392b");
        }
    }

    public static void aplicarTema(Activity a) {
        boolean claro = esClaro(a);
        a.setTheme(claro ? R.style.Theme_Panel_Light : R.style.Theme_Panel);
        aplicarTema((Context) a);
        int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        if (claro && Build.VERSION.SDK_INT >= 23) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (claro && Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        a.getWindow().setStatusBarColor(Color.TRANSPARENT);
        a.getWindow().setNavigationBarColor(Color.TRANSPARENT);
        a.getWindow().getDecorView().setSystemUiVisibility(flags);
        ocultarNavegacion(a);
    }

    public static void aplicarInsets(View v, WindowInsets insets) {
        WindowInsetsCompat ci = WindowInsetsCompat.toWindowInsetsCompat(insets, v);
        int bottom = ci.isVisible(WindowInsetsCompat.Type.navigationBars())
                ? insets.getSystemWindowInsetBottom() : 0;
        v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), bottom);
    }

    public static void ocultarNavegacion(Activity a) {
        try {
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(
                    a.getWindow(), a.getWindow().getDecorView());
            c.hide(WindowInsetsCompat.Type.navigationBars());
            c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } catch (Exception e) { }
    }

    public static int dp(Context c, int v) {
        return (int) (c.getResources().getDisplayMetrics().density * v);
    }

    public static Typeface titulo(Context c) {
        try {
            Typeface t = ResourcesCompat.getFont(c, R.font.outfit_regular);
            return t != null ? t : Typeface.DEFAULT_BOLD;
        } catch (Exception e) {
            return Typeface.DEFAULT_BOLD;
        }
    }

    public static Typeface texto(Context c) {
        try {
            Typeface t = ResourcesCompat.getFont(c, R.font.dm_sans_regular);
            return t != null ? t : Typeface.DEFAULT;
        } catch (Exception e) {
            return Typeface.DEFAULT;
        }
    }

    public static GradientDrawable fondo(int color, float radius) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(radius);
        return g;
    }
}
