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
import android.view.MenuItem;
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

import com.google.android.material.appbar.MaterialToolbar;
import com.google.android.material.bottomnavigation.BottomNavigationView;

public class MainActivity extends Activity {
    private static final String PANEL_URL = "https://panel-trafico.artedgarfernandez.workers.dev/";
    private static final int JOB_ID = 1701;
    private WebView web;
    private ProgressBar progreso;
    private FrameLayout raiz;
    private View errorOverlay;
    private MaterialToolbar barra;
    private BottomNavigationView nav;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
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
        ventana.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        );

        LinearLayout contenedor = new LinearLayout(this);
        contenedor.setOrientation(LinearLayout.VERTICAL);
        contenedor.setBackgroundColor(Ui.FONDO);
        contenedor.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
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

        barra = new MaterialToolbar(this);
        barra.setBackgroundColor(Ui.FONDO);
        barra.setTitle("Tráfico web");
        barra.setTitleTextColor(Ui.TEXTO);
        barra.inflateMenu(R.menu.menu_main);
        barra.setOnMenuItemClickListener(new MaterialToolbar.OnMenuItemClickListener() {
            @Override
            public boolean onMenuItemClick(MenuItem item) {
                int id = item.getItemId();
                if (id == R.id.accion_refrescar) {
                    if (web != null) web.reload();
                    return true;
                }
                if (id == R.id.accion_compartir) {
                    compartir();
                    return true;
                }
                return false;
            }
        });
        contenedor.addView(barra, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(56)));

        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(Ui.FONDO);
        contenedor.addView(raiz, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        nav = new BottomNavigationView(this);
        nav.setBackgroundColor(Ui.SUPERFICIE);
        nav.inflateMenu(R.menu.menu_bottom);
        nav.setSelectedItemId(R.id.nav_panel);
        nav.setOnItemSelectedListener(new BottomNavigationView.OnItemSelectedListener() {
            @Override
            public boolean onNavigationItemSelected(MenuItem item) {
                int id = item.getItemId();
                if (id == R.id.nav_historial) {
                    startActivity(new Intent(MainActivity.this, HistorialActivity.class));
                    return true;
                }
                if (id == R.id.nav_ajustes) {
                    startActivity(new Intent(MainActivity.this, SettingsActivity.class));
                    return true;
                }
                return id == R.id.nav_panel;
            }
        });
        contenedor.addView(nav, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(64)));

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

        try { WatchService.detener(this); } catch (Exception e) { }
        try {
            JobScheduler js = (JobScheduler) getSystemService(Context.JOB_SCHEDULER_SERVICE);
            js.cancel(JOB_ID);
            js.cancel(JOB_ID + 1);
        } catch (Exception e) { }
    }

    private void abrirPanel(String seccion) {
        if (web == null) return;
        String url = PANEL_URL;
        if (seccion != null && seccion.startsWith("sec-")) url += "#" + seccion;
        web.loadUrl(url);
    }

    private void compartir() {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TEXT, "Tráfico web · " + PANEL_URL);
        startActivity(Intent.createChooser(i, "Compartir panel"));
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
        if (nav != null) nav.setSelectedItemId(R.id.nav_panel);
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
        } catch (Exception e) { }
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
