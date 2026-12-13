package com.artedgar.panel;

import android.app.Activity;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;

public class MainActivity extends Activity {
    private static final String PANEL_URL = "https://panel-trafico.artedgarfernandez.workers.dev/";
    private static final int JOB_ID = 1701;
    private WebView web;
    private ProgressBar progreso;
    private FrameLayout raiz;
    private View errorOverlay;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            PanelWatch.crearCanal(this);
        } catch (Exception e) { }
        try {
            iniciar();
        } catch (Throwable e) {
            mostrarError(e);
        }
    }

    private void iniciar() {
        Window ventana = getWindow();
        ventana.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        ventana.setStatusBarColor(Color.TRANSPARENT);
        ventana.setNavigationBarColor(Color.TRANSPARENT);
        ventana.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        );

        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(Color.parseColor("#0d0d0d"));
        raiz.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                v.setPadding(
                        insets.getSystemWindowInsetLeft(),
                        insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(),
                        insets.getSystemWindowInsetBottom()
                );
                return insets;
            }
        });

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0d0d0d"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        web.addJavascriptInterface(new PanelBridge(), "PanelAndroid");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return manejarUrl(url);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return manejarUrl(request.getUrl().toString());
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (progreso != null) progreso.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (progreso != null) progreso.setVisibility(View.GONE);
                if (errorOverlay != null && raiz != null) {
                    raiz.removeView(errorOverlay);
                    errorOverlay = null;
                }
                try {
                    android.webkit.CookieManager.getInstance().flush();
                } catch (Exception e) { }
                try {
                    com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken()
                        .addOnCompleteListener(task -> {
                            if (task.isSuccessful() && task.getResult() != null) {
                                PanelWatch.registrarToken(MainActivity.this, task.getResult());
                            }
                        });
                } catch (Exception e) { }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, android.webkit.WebResourceError error) {
                if (request.isForMainFrame()) mostrarErrorWeb();
            }
        });

        raiz.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        progreso = new ProgressBar(this);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(90, 90);
        lp.gravity = Gravity.CENTER;
        progreso.setLayoutParams(lp);
        raiz.addView(progreso);

        setContentView(raiz);
        web.loadUrl(PANEL_URL);

        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
            }
        }

        try { WatchService.detener(this); } catch (Exception e) { }
        try {
            JobScheduler js = (JobScheduler) getSystemService(Context.JOB_SCHEDULER_SERVICE);
            js.cancel(JOB_ID);
            js.cancel(JOB_ID + 1);
        } catch (Exception e) { }
    }

    private void mostrarError(Throwable e) {
        java.io.StringWriter sw = new java.io.StringWriter();
        e.printStackTrace(new java.io.PrintWriter(sw));

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#0d0d0d"));
        LinearLayout caja = new LinearLayout(this);
        caja.setOrientation(LinearLayout.VERTICAL);
        caja.setGravity(Gravity.CENTER_HORIZONTAL);
        caja.setPadding(dp(28), dp(40), dp(28), dp(28));
        scroll.addView(caja);

        TextView titulo = new TextView(this);
        titulo.setText("No se pudo abrir el panel");
        titulo.setTextColor(Color.WHITE);
        titulo.setTextSize(22);
        titulo.setGravity(Gravity.CENTER);
        caja.addView(titulo);

        TextView texto = new TextView(this);
        texto.setText("Cierra la app y vuelve a abrirla. Si persiste, envía este detalle:");
        texto.setTextColor(Color.parseColor("#a3a3a3"));
        texto.setTextSize(13);
        texto.setGravity(Gravity.CENTER);
        texto.setPadding(0, dp(10), 0, dp(16));
        caja.addView(texto);

        TextView detalle = new TextView(this);
        detalle.setText(sw.toString());
        detalle.setTextColor(Color.parseColor("#a3a3a3"));
        detalle.setTextSize(10);
        detalle.setTextIsSelectable(true);
        detalle.setPadding(0, 0, 0, dp(16));
        caja.addView(detalle);

        Button reintentar = new Button(this);
        reintentar.setText("Reintentar");
        reintentar.setAllCaps(false);
        reintentar.setTextColor(Color.WHITE);
        reintentar.setBackgroundColor(Color.parseColor("#004d91"));
        reintentar.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                MainActivity.this.recreate();
            }
        });
        caja.addView(reintentar);

        Button salir = new Button(this);
        salir.setText("Salir");
        salir.setAllCaps(false);
        salir.setTextColor(Color.parseColor("#a3a3a3"));
        salir.setBackgroundColor(Color.TRANSPARENT);
        salir.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                MainActivity.this.finishAffinity();
            }
        });
        caja.addView(salir);

        setContentView(scroll);
    }

    private void mostrarErrorWeb() {
        if (raiz == null || errorOverlay != null) return;

        LinearLayout caja = new LinearLayout(this);
        caja.setOrientation(LinearLayout.VERTICAL);
        caja.setGravity(Gravity.CENTER);
        caja.setBackgroundColor(Color.parseColor("#0d0d0d"));
        caja.setPadding(dp(32), dp(32), dp(32), dp(32));

        TextView titulo = new TextView(this);
        titulo.setText("Sin conexión");
        titulo.setTextColor(Color.WHITE);
        titulo.setTextSize(22);
        titulo.setGravity(Gravity.CENTER);
        caja.addView(titulo);

        TextView texto = new TextView(this);
        texto.setText("No se pudo cargar el panel. Revisa tu conexión e inténtalo de nuevo.");
        texto.setTextColor(Color.parseColor("#a3a3a3"));
        texto.setTextSize(14);
        texto.setGravity(Gravity.CENTER);
        texto.setPadding(0, dp(10), 0, dp(24));
        caja.addView(texto);

        Button reintentar = new Button(this);
        reintentar.setText("Reintentar");
        reintentar.setAllCaps(false);
        reintentar.setTextColor(Color.WHITE);
        reintentar.setBackgroundColor(Color.parseColor("#004d91"));
        reintentar.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (errorOverlay != null && raiz != null) {
                    raiz.removeView(errorOverlay);
                    errorOverlay = null;
                }
                web.reload();
            }
        });
        caja.addView(reintentar);

        errorOverlay = caja;
        raiz.addView(caja, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private int dp(int v) {
        return (int) (getResources().getDisplayMetrics().density * v);
    }

    private boolean manejarUrl(String url) {
        if (url == null) return false;
        if (url.startsWith("http://") || url.startsWith("https://")) return false;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception e) {
            // sin app para abrir el esquema; se ignora
        }
        return true;
    }

    public static void programarComprobacion(Context ctx) {
        try {
            JobScheduler js = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            ComponentName comp = new ComponentName(ctx, CheckJobService.class);
            JobInfo.Builder b = new JobInfo.Builder(JOB_ID, comp)
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPeriodic(15 * 60 * 1000)
                    .setPersisted(true);
            js.schedule(b.build());

            JobInfo.Builder ahora = new JobInfo.Builder(JOB_ID + 1, comp)
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setOverrideDeadline(1000);
            js.schedule(ahora.build());
        } catch (Exception e) {
            // si el sistema no permite el job, la app sigue funcionando
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    public class PanelBridge {
        @JavascriptInterface
        public void abrirAjustes() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    startActivity(new Intent(MainActivity.this, SettingsActivity.class));
                }
            });
        }
    }
}
