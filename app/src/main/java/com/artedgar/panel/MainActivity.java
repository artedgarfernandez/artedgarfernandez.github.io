package com.artedgar.panel;

import android.app.Activity;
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
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;


public class MainActivity extends Activity {
    private WebView web;
    private ProgressBar progreso;
    private FrameLayout raiz;
    private View errorOverlay;
    private LinearLayout nav;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Ui.aplicarTema(this);
        try { PanelWatch.crearCanal(this); } catch (Exception e) { }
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
        LinearLayout contenedor = new LinearLayout(this);
        contenedor.setOrientation(LinearLayout.VERTICAL);
        contenedor.setBackgroundColor(Ui.FONDO);
        contenedor.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int fondo = Ui.aplicarInsets(v, insets);
                if (nav != null) nav.setTranslationY(-(fondo + dp(8)));
                return insets;
            }
        });

        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(Ui.FONDO);
        contenedor.addView(raiz, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        nav = Navegacion.crear(this, "panel");

        web = new WebView(this);
        web.setBackgroundColor(Ui.FONDO);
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
                boolean login = url != null && url.contains("/login");
                if (nav != null) nav.setVisibility(login ? View.GONE : View.VISIBLE);
                web.evaluateJavascript("!!document.getElementById('form-acceso')", value -> {
                    if (nav != null && "true".equals(value)) nav.setVisibility(View.GONE);
                });
                if (errorOverlay != null && raiz != null) {
                    raiz.removeView(errorOverlay);
                    errorOverlay = null;
                }
                try {
                    android.webkit.CookieManager.getInstance().flush();
                } catch (Exception e) { }
                aplicarTemaPanel();
                if (!login) web.evaluateJavascript("(function(){var f=document.querySelector('.flotantes'); if(f){f.style.display='none';} document.body.style.paddingBottom='150px';})()", null);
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

        FrameLayout.LayoutParams lpNav = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM);
        lpNav.leftMargin = dp(12);
        lpNav.rightMargin = dp(12);
        raiz.addView(nav, lpNav);
        nav.setVisibility(View.GONE);

        progreso = new ProgressBar(this);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(72, 72);
        lp.gravity = Gravity.CENTER;
        progreso.setLayoutParams(lp);
        raiz.addView(progreso);

        setContentView(contenedor);

        String seccion = getIntent().getStringExtra("panel_seccion");
        abrirPanel(seccion);

        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
            }
        }

    }

    public void refrescarPanel() {
        if (web == null) return;
        web.evaluateJavascript(
                "(function(){var b=document.getElementById('refresh');" +
                "if(b){b.click();}else{location.reload();}})()", null);
    }

    public void subirPanel() {
        if (web == null) return;
        web.evaluateJavascript("window.scrollTo({top:0,behavior:'smooth'})", null);
    }

    private void abrirPanel(String seccion) {
        if (web == null) return;
        String url = Api.BASE + "?app=1";
        if (seccion != null && seccion.startsWith("sec-")) url += "#" + seccion;
        web.loadUrl(url);
    }

    private void aplicarTemaPanel() {
        if (web == null) return;
        String tema = Ajustes.tema(this);
        String js;
        if ("claro".equals(tema)) js = "aplicarTema('light')";
        else if ("oscuro".equals(tema)) js = "aplicarTema('dark')";
        else js = "aplicarTema(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')";
        try { web.evaluateJavascript(js, null); } catch (Exception e) { }
    }


    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        abrirPanel(intent.getStringExtra("panel_seccion"));
    }

    @Override
    protected void onResume() {
        super.onResume();
        aplicarTemaPanel();
    }

    private void mostrarError(Throwable e) {
        java.io.StringWriter sw = new java.io.StringWriter();
        e.printStackTrace(new java.io.PrintWriter(sw));

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Ui.FONDO);
        LinearLayout caja = new LinearLayout(this);
        caja.setOrientation(LinearLayout.VERTICAL);
        caja.setGravity(Gravity.CENTER_HORIZONTAL);
        caja.setPadding(dp(28), dp(40), dp(28), dp(28));
        scroll.addView(caja);

        TextView titulo = new TextView(this);
        titulo.setText("No se pudo abrir el panel");
        titulo.setTextColor(Ui.TEXTO);
        titulo.setTextSize(22);
        titulo.setTypeface(Ui.titulo(this));
        titulo.setGravity(Gravity.CENTER);
        caja.addView(titulo);

        TextView texto = new TextView(this);
        texto.setText("Cierra la app y vuelve a abrirla. Si persiste, envía este detalle:");
        texto.setTextColor(Ui.SUAVE);
        texto.setTextSize(13);
        texto.setTypeface(Ui.texto(this));
        texto.setGravity(Gravity.CENTER);
        texto.setPadding(0, dp(10), 0, dp(16));
        caja.addView(texto);

        TextView detalle = new TextView(this);
        detalle.setText(sw.toString());
        detalle.setTextColor(Ui.SUAVE);
        detalle.setTextSize(10);
        detalle.setTextIsSelectable(true);
        detalle.setPadding(0, 0, 0, dp(16));
        caja.addView(detalle);

        Button reintentar = new Button(this);
        reintentar.setText("Reintentar");
        reintentar.setAllCaps(false);
        reintentar.setTextColor(Color.WHITE);
        reintentar.setBackground(Ui.fondo(Ui.ACENTO_OSCURO, dp(12)));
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
        salir.setTextColor(Ui.SUAVE);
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
        caja.setBackgroundColor(Ui.FONDO);
        caja.setPadding(dp(32), dp(32), dp(32), dp(32));

        TextView titulo = new TextView(this);
        titulo.setText("Sin conexión");
        titulo.setTextColor(Ui.TEXTO);
        titulo.setTextSize(22);
        titulo.setTypeface(Ui.titulo(this));
        titulo.setGravity(Gravity.CENTER);
        caja.addView(titulo);

        TextView texto = new TextView(this);
        texto.setText("No se pudo cargar el panel. Revisa tu conexión e inténtalo de nuevo.");
        texto.setTextColor(Ui.SUAVE);
        texto.setTextSize(14);
        texto.setTypeface(Ui.texto(this));
        texto.setGravity(Gravity.CENTER);
        texto.setPadding(0, dp(10), 0, dp(24));
        caja.addView(texto);

        Button reintentar = new Button(this);
        reintentar.setText("Reintentar");
        reintentar.setAllCaps(false);
        reintentar.setTextColor(Color.WHITE);
        reintentar.setBackground(Ui.fondo(Ui.ACENTO_OSCURO, dp(12)));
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
        return Ui.dp(this, v);
    }

    private boolean manejarUrl(String url) {
        if (url == null) return false;
        if (url.startsWith("http://") || url.startsWith("https://")) return false;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception e) { }
        return true;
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
        public void ocultarBarra() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (nav != null) nav.setVisibility(View.GONE);
                }
            });
        }

        @JavascriptInterface
        public void mostrarBarra() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (nav != null) nav.setVisibility(View.VISIBLE);
                }
            });
        }

        @JavascriptInterface
        public void notificarAlerta(String titulo, String texto) {
            try {
                String t = (titulo == null || titulo.isEmpty()) ? "Panel de tráfico" : titulo;
                String c = (texto == null) ? "" : texto;
                PanelWatch.notificarAlerta(MainActivity.this, t, c);
            } catch (Exception e) { }
        }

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
