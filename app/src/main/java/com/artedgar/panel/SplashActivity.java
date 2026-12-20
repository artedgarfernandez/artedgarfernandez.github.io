package com.artedgar.panel;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PorterDuff;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;

public class SplashActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Ui.aplicarTema(this);

        FrameLayout raiz = new FrameLayout(this);
        raiz.setBackground(new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{Ui.SUPERFICIE, Ui.FONDO}));

        LinearLayout centro = new LinearLayout(this);
        centro.setOrientation(LinearLayout.VERTICAL);
        centro.setGravity(Gravity.CENTER_HORIZONTAL);

        ImageView logo = new ImageView(this);
        int id = getResources().getIdentifier("logo_splash", "drawable", getPackageName());
        if (id == 0) id = getResources().getIdentifier("ic_launcher", "mipmap", getPackageName());
        logo.setImageResource(id);
        if (Ui.esClaro(this)) {
            logo.setColorFilter(Ui.ACENTO_OSCURO, PorterDuff.Mode.SRC_IN);
        }
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        logo.setAdjustViewBounds(true);
        logo.setLayoutParams(new LinearLayout.LayoutParams(dp(210), ViewGroup.LayoutParams.WRAP_CONTENT));
        centro.addView(logo);

        ProgressBar pb = new ProgressBar(this);
        LinearLayout.LayoutParams lpPb = new LinearLayout.LayoutParams(dp(28), dp(28));
        lpPb.setMargins(0, dp(30), 0, 0);
        pb.setLayoutParams(lpPb);
        pb.getIndeterminateDrawable().setColorFilter(Ui.SUAVE, PorterDuff.Mode.SRC_IN);
        centro.addView(pb);

        FrameLayout.LayoutParams lpCentro = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lpCentro.gravity = Gravity.CENTER;
        raiz.addView(centro, lpCentro);

        setContentView(raiz);

        new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
            @Override
            public void run() {
                if (isFinishing()) return;
                Class<?> destino;
                if (!Ajustes.onboardingVisto(SplashActivity.this)) {
                    destino = WelcomeActivity.class;
                } else if (Ajustes.bloqueoActivo(SplashActivity.this) && Ajustes.tienePin(SplashActivity.this)) {
                    destino = LockActivity.class;
                } else {
                    destino = MainActivity.class;
                }
                startActivity(new Intent(SplashActivity.this, destino));
                overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out);
                finish();
            }
        }, 600);
    }

    private int dp(int v) {
        return (int) (getResources().getDisplayMetrics().density * v);
    }
}
