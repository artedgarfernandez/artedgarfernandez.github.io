package com.artedgar.panel;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;

import androidx.core.content.res.ResourcesCompat;

public final class Ui {
    public static final int FONDO = Color.parseColor("#050505");
    public static final int SUPERFICIE = Color.parseColor("#101010");
    public static final int TARJETA = Color.parseColor("#151515");
    public static final int BORDE = Color.parseColor("#262626");
    public static final int TEXTO = Color.parseColor("#f4f7fb");
    public static final int SUAVE = Color.parseColor("#9aa4b2");
    public static final int ACENTO = Color.parseColor("#4c8fd8");
    public static final int ACENTO_OSCURO = Color.parseColor("#004d91");
    public static final int EXITO = Color.parseColor("#1f8a55");
    public static final int PELIGRO = Color.parseColor("#c0392b");

    private Ui() { }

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
