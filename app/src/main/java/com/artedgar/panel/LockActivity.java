package com.artedgar.panel;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.hardware.fingerprint.FingerprintManager;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.text.InputFilter;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

public class LockActivity extends Activity {
    private EditText campoPin;
    private TextView error;
    private CancellationSignal cancelacion;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Ui.aplicarTema(this);

        if (!Ajustes.bloqueoActivo(this) || !Ajustes.tienePin(this)) {
            abrir();
            return;
        }

        getWindow().setStatusBarColor(Color.parseColor("#2b2b2b"));
        getWindow().setNavigationBarColor(Color.parseColor("#050505"));

        FrameLayout raiz = new FrameLayout(this);
        raiz.setBackground(new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{Color.parseColor("#2b2b2b"), Color.parseColor("#050505")}));

        LinearLayout caja = new LinearLayout(this);
        caja.setOrientation(LinearLayout.VERTICAL);
        caja.setGravity(Gravity.CENTER_HORIZONTAL);
        caja.setPadding(dp(32), dp(32), dp(32), dp(32));

        ImageView logo = new ImageView(this);
        int id = getResources().getIdentifier("logo_splash", "drawable", getPackageName());
        if (id != 0) {
            logo.setImageResource(id);
            logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
            logo.setAdjustViewBounds(true);
            logo.setLayoutParams(new LinearLayout.LayoutParams(dp(180), ViewGroup.LayoutParams.WRAP_CONTENT));
            caja.addView(logo);
        }

        TextView titulo = new TextView(this);
        titulo.setText("Introduce tu PIN");
        titulo.setTextColor(Color.WHITE);
        titulo.setTextSize(15);
        titulo.setTypeface(Typeface.DEFAULT_BOLD);
        titulo.setPadding(0, dp(28), 0, dp(10));
        caja.addView(titulo);

        campoPin = new EditText(this);
        campoPin.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        campoPin.setFilters(new InputFilter[]{new InputFilter.LengthFilter(4)});
        campoPin.setGravity(Gravity.CENTER);
        campoPin.setTextSize(24);
        campoPin.setTextColor(Color.WHITE);
        campoPin.setLetterSpacing(0.3f);
        campoPin.setImeOptions(EditorInfo.IME_ACTION_DONE);
        GradientDrawable fondoCampo = new GradientDrawable();
        fondoCampo.setColor(Color.parseColor("#151515"));
        fondoCampo.setCornerRadius(dp(12));
        fondoCampo.setStroke(dp(1), Color.parseColor("#262626"));
        campoPin.setBackground(fondoCampo);
        campoPin.setPadding(dp(12), dp(10), dp(12), dp(10));
        LinearLayout.LayoutParams lpPin = new LinearLayout.LayoutParams(dp(200), ViewGroup.LayoutParams.WRAP_CONTENT);
        campoPin.setLayoutParams(lpPin);
        caja.addView(campoPin);

        error = new TextView(this);
        error.setTextColor(Color.parseColor("#ff8a80"));
        error.setTextSize(12);
        error.setPadding(0, dp(8), 0, dp(4));
        caja.addView(error);

        Button entrar = new Button(this);
        entrar.setText("Desbloquear");
        entrar.setAllCaps(false);
        entrar.setTextColor(Color.WHITE);
        entrar.setTextSize(14);
        GradientDrawable fondoBoton = new GradientDrawable();
        fondoBoton.setColor(Color.parseColor("#004d91"));
        fondoBoton.setCornerRadius(dp(10));
        entrar.setBackground(fondoBoton);
        LinearLayout.LayoutParams lpEntrar = new LinearLayout.LayoutParams(dp(200), ViewGroup.LayoutParams.WRAP_CONTENT);
        lpEntrar.setMargins(0, dp(6), 0, dp(6));
        entrar.setLayoutParams(lpEntrar);
        entrar.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                comprobarPin();
            }
        });
        caja.addView(entrar);

        if (Build.VERSION.SDK_INT >= 28 && huellaDisponible()) {
            Button huella = new Button(this);
            huella.setText("Usar huella");
            huella.setAllCaps(false);
            huella.setTextColor(Color.parseColor("#4c8fd8"));
            huella.setTextSize(13);
            huella.setBackgroundColor(Color.TRANSPARENT);
            huella.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    mostrarHuella();
                }
            });
            caja.addView(huella);
        }

        FrameLayout.LayoutParams lpCaja = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lpCaja.gravity = Gravity.CENTER;
        raiz.addView(caja, lpCaja);

        setContentView(raiz);

        campoPin.setOnEditorActionListener(new TextView.OnEditorActionListener() {
            @Override
            public boolean onEditorAction(TextView v, int actionId, android.view.KeyEvent event) {
                if (actionId == EditorInfo.IME_ACTION_DONE) {
                    comprobarPin();
                    return true;
                }
                return false;
            }
        });
    }

    private void comprobarPin() {
        String valor = campoPin.getText().toString();
        if (Ajustes.verificarPin(this, valor)) {
            abrir();
        } else {
            error.setText("PIN incorrecto");
            campoPin.setText("");
        }
    }

    private boolean huellaDisponible() {
        if (Build.VERSION.SDK_INT >= 28) {
            FingerprintManager fm = (FingerprintManager) getSystemService(FINGERPRINT_SERVICE);
            return fm != null && fm.isHardwareDetected() && fm.hasEnrolledFingerprints();
        }
        return false;
    }

    private void mostrarHuella() {
        if (Build.VERSION.SDK_INT < 28) return;
        cancelacion = BiometricHelper.mostrar(this, new Runnable() {
            @Override
            public void run() {
                abrir();
            }
        });
    }

    private void abrir() {
        String seccion = getIntent().getStringExtra("panel_seccion");
        Intent destino = new Intent(this, seccion != null ? MainActivity.class : HoyActivity.class);
        if (seccion != null) destino.putExtra("panel_seccion", seccion);
        startActivity(destino);
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out);
        finish();
    }

    @Override
    public void onBackPressed() {
        finishAffinity();
    }

    @Override
    protected void onDestroy() {
        if (cancelacion != null) {
            try {
                cancelacion.cancel();
            } catch (Exception e) {
            }
            cancelacion = null;
        }
        super.onDestroy();
    }

    private int dp(int v) {
        return (int) (getResources().getDisplayMetrics().density * v);
    }
}
