package com.artedgar.panel;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.app.TimePickerDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputFilter;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.TimePicker;
import android.widget.Toast;

public class SettingsActivity extends Activity {
    private static int FONDO = Ui.FONDO;
    private static int TARJETA = Ui.TARJETA;
    private static int BORDE = Ui.BORDE;
    private static int TEXTO = Ui.TEXTO;
    private static int SUAVE = Ui.SUAVE;
    private static int ACENTO = Ui.ACENTO;
    private static int BOTON = Ui.ACENTO_OSCURO;

    private Switch swSilencio;
    private Switch swResumen;
    private Button btnDesde;
    private Button btnHasta;
    private Button btnHoraResumen;
    private Switch swBloqueo;
    private Switch swAlerta;
    private Spinner spUmbral;
    private Spinner spIntervalo;
    private boolean primeraIntervalo = true;
    private boolean actualizando = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Ui.aplicarTema(this);
        FONDO = Ui.FONDO; TARJETA = Ui.TARJETA; BORDE = Ui.BORDE;
        TEXTO = Ui.TEXTO; SUAVE = Ui.SUAVE; ACENTO = Ui.ACENTO; BOTON = Ui.ACENTO_OSCURO;

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(FONDO);
        LinearLayout raiz = new LinearLayout(this);
        raiz.setOrientation(LinearLayout.VERTICAL);
        raiz.setPadding(dp(20), dp(24), dp(20), dp(32));
        scroll.addView(raiz);

        LinearLayout cabecera = new LinearLayout(this);
        cabecera.setOrientation(LinearLayout.HORIZONTAL);
        cabecera.setGravity(Gravity.CENTER_VERTICAL);
        TextView atras = new TextView(this);
        atras.setText("‹");
        atras.setTextColor(ACENTO);
        atras.setTextSize(30);
        atras.setGravity(Gravity.CENTER);
        atras.setMinWidth(dp(48));
        atras.setMinHeight(dp(48));
        atras.setPadding(0, 0, dp(8), 0);
        atras.setContentDescription("Volver");
        atras.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        });
        cabecera.addView(atras);

        TextView titulo = new TextView(this);
        titulo.setText("Ajustes");
        titulo.setTextColor(TEXTO);
        titulo.setTextSize(26);
        titulo.setTypeface(Ui.titulo(this));
        cabecera.addView(titulo);
        raiz.addView(cabecera);

        TextView sub = new TextView(this);
        sub.setText("Panel de tráfico · Edgar Fernández");
        sub.setTextColor(SUAVE);
        sub.setTextSize(12);
        sub.setPadding(0, dp(2), 0, dp(18));
        raiz.addView(sub);

        LinearLayout cardNotif = tarjeta(raiz, "Notificaciones");
        TextView notifInfo = new TextView(this);
        notifInfo.setText("Las notificaciones llegan por FCM aunque cierres la app.");
        notifInfo.setTextColor(SUAVE);
        notifInfo.setTextSize(12);
        notifInfo.setTypeface(Ui.texto(this));
        notifInfo.setPadding(0, dp(8), 0, dp(10));
        cardNotif.addView(notifInfo);
        separador(cardNotif);
        boton(cardNotif, "Enviar notificación de prueba", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                PanelWatch.probarNotificacion(SettingsActivity.this);
                Toast.makeText(SettingsActivity.this, "Prueba enviada", Toast.LENGTH_SHORT).show();
            }
        });
        separador(cardNotif);

        LinearLayout cardTema = tarjeta(raiz, "Apariencia");
        LinearLayout filaTema = filaBase(cardTema, "Tema del panel", "Sistema, claro u oscuro");
        final Spinner spTema = new Spinner(this);
        ArrayAdapter<String> adTema = new ArrayAdapter<String>(this,
                android.R.layout.simple_spinner_dropdown_item,
                new String[]{"Sistema", "Claro", "Oscuro"});
        spTema.setAdapter(adTema);
        String temaActual = Ajustes.tema(this);
        spTema.setSelection("claro".equals(temaActual) ? 1 : "oscuro".equals(temaActual) ? 2 : 0);
        final boolean[] primeraTema = {true};
        spTema.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                if (primeraTema[0]) {
                    primeraTema[0] = false;
                    return;
                }
                String nuevo = pos == 1 ? "claro" : pos == 2 ? "oscuro" : "sistema";
                if (nuevo.equals(Ajustes.tema(SettingsActivity.this))) return;
                Ajustes.setTema(SettingsActivity.this, nuevo);
                Toast.makeText(SettingsActivity.this, "Tema aplicado", Toast.LENGTH_SHORT).show();
                recreate();
            }
            @Override
            public void onNothingSelected(AdapterView<?> parent) { }
        });
        filaTema.addView(spTema);
        separador(cardTema);

        LinearLayout cardAvisos = tarjeta(raiz, "Avisos");
        switchFila(cardAvisos, "Visitas a la web", "Cuando alguien entra a tu web",
                Ajustes.aviso(this, "page_view"), avisoListener("page_view"));
        separador(cardAvisos);
        switchFila(cardAvisos, "Obras abiertas", "Cuando abren una obra en el visor",
                Ajustes.aviso(this, "obra_abierta"), avisoListener("obra_abierta"));
        separador(cardAvisos);
        switchFila(cardAvisos, "Clics en WhatsApp", "Cuando pulsan el botón de WhatsApp",
                Ajustes.aviso(this, "whatsapp_click"), avisoListener("whatsapp_click"));
        separador(cardAvisos);
        switchFila(cardAvisos, "Clics en correo", "Cuando pulsan tu correo",
                Ajustes.aviso(this, "email_click"), avisoListener("email_click"));
        separador(cardAvisos);
        switchFila(cardAvisos, "Clics en teléfono", "Cuando pulsan el teléfono",
                Ajustes.aviso(this, "telefono_click"), avisoListener("telefono_click"));

        LinearLayout cardResumen = tarjeta(raiz, "Resumen diario");
        swResumen = switchFila(cardResumen, "Resumen cada día", "Un aviso con lo de ayer · 08:00",
                Ajustes.resumenActivo(this), new CompoundButton.OnCheckedChangeListener() {
                    @Override
                    public void onCheckedChanged(CompoundButton b, boolean activo) {
                        Ajustes.setResumenActivo(SettingsActivity.this, activo);
                        actualizarResumen();
                    }
                });
        separador(cardResumen);
        LinearLayout filaResumen = filaBase(cardResumen, "Hora del resumen", "Lo envía el servidor a las 08:00");
        filaResumen.setVisibility(View.GONE);
        btnHoraResumen = botonSecundario(Ajustes.hora(Ajustes.resumenHora(this)));
        btnHoraResumen.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                new TimePickerDialog(SettingsActivity.this, new TimePickerDialog.OnTimeSetListener() {
                    @Override
                    public void onTimeSet(TimePicker view, int h, int m) {
                        Ajustes.setResumenHora(SettingsActivity.this, h * 60 + m);
                        actualizarResumen();
                    }
                }, Ajustes.resumenHora(SettingsActivity.this) / 60,
                        Ajustes.resumenHora(SettingsActivity.this) % 60, true).show();
            }
        });
        filaResumen.addView(btnHoraResumen);

        LinearLayout cardAlerta = tarjeta(raiz, "Alerta de tráfico");
        swAlerta = switchFila(cardAlerta, "Avisar si hay mucho tráfico",
                "Cuando se supere el umbral", Ajustes.alertaActiva(this),
                new CompoundButton.OnCheckedChangeListener() {
                    @Override
                    public void onCheckedChanged(CompoundButton b, boolean activo) {
                        Ajustes.setAlertaActiva(SettingsActivity.this, activo);
                    }
                });
        separador(cardAlerta);
        LinearLayout filaUmbral = filaBase(cardAlerta, "Umbral", "Visitas en los últimos 30 min");
        spUmbral = new Spinner(this);
        ArrayAdapter<String> adUmbral = new ArrayAdapter<String>(this,
                android.R.layout.simple_spinner_dropdown_item,
                new String[]{"5 visitas", "10 visitas", "20 visitas", "50 visitas"});
        spUmbral.setAdapter(adUmbral);
        final int[] umbrales = {5, 10, 20, 50};
        int actualUmbral = Ajustes.alertaUmbral(this);
        spUmbral.setSelection(actualUmbral == 5 ? 0 : actualUmbral == 20 ? 2 : actualUmbral == 50 ? 3 : 1);
        spUmbral.setLayoutParams(new LinearLayout.LayoutParams(dp(110), ViewGroup.LayoutParams.WRAP_CONTENT));
        final boolean[] primeraUmbral = {true};
        spUmbral.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> parent, View view, int pos, long id) {
                if (primeraUmbral[0]) {
                    primeraUmbral[0] = false;
                    return;
                }
                Ajustes.setAlertaUmbral(SettingsActivity.this, umbrales[pos]);
            }

            @Override
            public void onNothingSelected(AdapterView<?> parent) { }
        });
        filaUmbral.addView(spUmbral);

        LinearLayout cardSilencio = tarjeta(raiz, "Horas de silencio");
        swSilencio = switchFila(cardSilencio, "No molestar", "Los avisos no suenan en ese horario",
                Ajustes.silencioActivo(this), new CompoundButton.OnCheckedChangeListener() {
                    @Override
                    public void onCheckedChanged(CompoundButton b, boolean activo) {
                        Ajustes.setSilencioActivo(SettingsActivity.this, activo);
                        actualizarSilencio();
                    }
                });
        separador(cardSilencio);
        filaBase(cardSilencio, "Horario", "Desde y hasta");

        LinearLayout botonesHoras = new LinearLayout(this);
        botonesHoras.setOrientation(LinearLayout.HORIZONTAL);
        botonesHoras.setPadding(0, 0, 0, dp(6));
        btnDesde = botonSecundario("Desde " + Ajustes.hora(Ajustes.silencioInicio(this)));
        btnHasta = botonSecundario("Hasta " + Ajustes.hora(Ajustes.silencioFin(this)));
        LinearLayout.LayoutParams lpDesde = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lpDesde.setMargins(0, 0, dp(6), 0);
        btnDesde.setLayoutParams(lpDesde);
        btnHasta.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        btnDesde.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                new TimePickerDialog(SettingsActivity.this, new TimePickerDialog.OnTimeSetListener() {
                    @Override
                    public void onTimeSet(TimePicker view, int h, int m) {
                        Ajustes.setSilencioInicio(SettingsActivity.this, h * 60 + m);
                        actualizarSilencio();
                    }
                }, Ajustes.silencioInicio(SettingsActivity.this) / 60,
                        Ajustes.silencioInicio(SettingsActivity.this) % 60, true).show();
            }
        });
        btnHasta.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                new TimePickerDialog(SettingsActivity.this, new TimePickerDialog.OnTimeSetListener() {
                    @Override
                    public void onTimeSet(TimePicker view, int h, int m) {
                        Ajustes.setSilencioFin(SettingsActivity.this, h * 60 + m);
                        actualizarSilencio();
                    }
                }, Ajustes.silencioFin(SettingsActivity.this) / 60,
                        Ajustes.silencioFin(SettingsActivity.this) % 60, true).show();
            }
        });
        botonesHoras.addView(btnDesde);
        botonesHoras.addView(btnHasta);
        cardSilencio.addView(botonesHoras);

        LinearLayout cardSistema = tarjeta(raiz, "Sistema");
        boton(cardSistema, "Historial de avisos", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                startActivity(new Intent(SettingsActivity.this, HistorialActivity.class));
            }
        });
        boton(cardSistema, "Probar notificación", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (Build.VERSION.SDK_INT >= 24 && !nm.areNotificationsEnabled()) {
                    Toast.makeText(SettingsActivity.this, "Activa las notificaciones primero", Toast.LENGTH_LONG).show();
                    return;
                }
                PanelWatch.probar(SettingsActivity.this);
                Toast.makeText(SettingsActivity.this, "Notificación enviada", Toast.LENGTH_SHORT).show();
            }
        });
        boton(cardSistema, "Permiso de notificaciones", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                abrirAjustesNotificaciones();
            }
        });
        boton(cardSistema, "Batería sin restricciones", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pedirBateria();
            }
        });

        LinearLayout cardSeguridad = tarjeta(raiz, "Seguridad");
        swBloqueo = switchFila(cardSeguridad, "Bloqueo al abrir", "Pide PIN o huella al entrar",
                Ajustes.bloqueoActivo(this), new CompoundButton.OnCheckedChangeListener() {
                    @Override
                    public void onCheckedChanged(CompoundButton b, boolean activo) {
                        if (actualizando) return;
                        if (activo) activarBloqueo();
                        else desactivarBloqueo();
                    }
                });
        separador(cardSeguridad);
        boton(cardSeguridad, "Cambiar PIN", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pedirPinNuevo();
            }
        });

        LinearLayout cardAcerca = tarjeta(raiz, "Acerca de");
        TextView version = new TextView(this);
        version.setText("Tráfico web " + BuildConfig.VERSION_NAME);
        version.setTextColor(TEXTO);
        version.setTextSize(14);
        version.setTypeface(Ui.texto(this));
        cardAcerca.addView(version);
        TextView acerca = new TextView(this);
        acerca.setText("Panel privado de tráfico web de Edgar Fernández.");
        acerca.setTextColor(SUAVE);
        acerca.setTextSize(12);
        acerca.setTypeface(Ui.texto(this));
        acerca.setPadding(0, dp(4), 0, dp(10));
        cardAcerca.addView(acerca);
        separador(cardAcerca);
        boton(cardAcerca, "Ver portafolio", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://artedgarfernandez.github.io/")));
            }
        });
        separador(cardAcerca);
        boton(cardAcerca, "Ver introducción", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                startActivity(new Intent(SettingsActivity.this, WelcomeActivity.class));
            }
        });
        separador(cardAcerca);
        boton(cardAcerca, "Cerrar sesión", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    android.webkit.CookieManager.getInstance().removeAllCookies(null);
                    android.webkit.CookieManager.getInstance().flush();
                } catch (Exception e) { }
                Intent i = new Intent(SettingsActivity.this, MainActivity.class);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
                startActivity(i);
                finish();
            }
        });
        separador(cardAcerca);


        TextView pie = new TextView(this);
        pie.setText("Tráfico web · " + BuildConfig.VERSION_NAME);
        pie.setTextColor(SUAVE);
        pie.setTextSize(11);
        pie.setGravity(Gravity.CENTER);
        pie.setPadding(0, dp(14), 0, 0);
        raiz.addView(pie);

        setContentView(scroll);
        actualizarSilencio();
        actualizarResumen();
    }

    private CompoundButton.OnCheckedChangeListener avisoListener(final String evento) {
        return new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton b, boolean activo) {
                Ajustes.setAviso(SettingsActivity.this, evento, activo);
            }
        };
    }

    private LinearLayout tarjeta(LinearLayout padre, String titulo) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(TARJETA);
        bg.setCornerRadius(dp(16));
        bg.setStroke(dp(1), BORDE);
        card.setBackground(bg);
        card.setPadding(dp(16), dp(14), dp(16), dp(12));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, 0, 0, dp(14));
        card.setLayoutParams(lp);

        TextView t = new TextView(this);
        t.setText(titulo.toUpperCase());
        t.setTextColor(SUAVE);
        t.setTextSize(11);
        t.setLetterSpacing(0.12f);
        t.setPadding(0, 0, 0, dp(2));
        card.addView(t);
        padre.addView(card);
        return card;
    }

    private LinearLayout filaBase(LinearLayout card, String titulo, String sub) {
        LinearLayout fila = new LinearLayout(this);
        fila.setOrientation(LinearLayout.HORIZONTAL);
        fila.setGravity(Gravity.CENTER_VERTICAL);
        fila.setPadding(0, dp(10), 0, dp(10));

        LinearLayout textos = new LinearLayout(this);
        textos.setOrientation(LinearLayout.VERTICAL);
        textos.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView t = new TextView(this);
        t.setText(titulo);
        t.setTextColor(TEXTO);
        t.setTextSize(15);
        textos.addView(t);

        if (sub != null && !sub.isEmpty()) {
            TextView s = new TextView(this);
            s.setText(sub);
            s.setTextColor(SUAVE);
            s.setTextSize(12);
            s.setPadding(0, dp(2), 0, 0);
            textos.addView(s);
        }

        fila.addView(textos);
        card.addView(fila);
        return fila;
    }

    private Switch switchFila(LinearLayout card, String titulo, String sub, boolean activo,
                              CompoundButton.OnCheckedChangeListener listener) {
        LinearLayout fila = filaBase(card, titulo, sub);
        Switch sw = new Switch(this);
        sw.setChecked(activo);
        sw.setContentDescription(titulo);
        sw.setOnCheckedChangeListener(listener);
        fila.addView(sw);
        return sw;
    }

    private void separador(LinearLayout card) {
        View v = new View(this);
        v.setBackgroundColor(BORDE);
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)));
        card.addView(v);
    }

    private Button boton(LinearLayout card, String texto, View.OnClickListener listener) {
        Button b = new Button(this);
        b.setText(texto);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(14);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(BOTON);
        bg.setCornerRadius(dp(10));
        b.setBackground(bg);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, dp(5), 0, dp(5));
        b.setLayoutParams(lp);
        b.setOnClickListener(listener);
        card.addView(b);
        return b;
    }

    private Button botonSecundario(String texto) {
        Button b = new Button(this);
        b.setText(texto);
        b.setAllCaps(false);
        b.setTextColor(ACENTO);
        b.setTextSize(13);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.TRANSPARENT);
        bg.setCornerRadius(dp(10));
        bg.setStroke(dp(1), ACENTO);
        b.setBackground(bg);
        return b;
    }


    private void actualizarSilencio() {
        boolean activo = Ajustes.silencioActivo(this);
        if (btnDesde != null) {
            btnDesde.setText("Desde " + Ajustes.hora(Ajustes.silencioInicio(this)));
            btnDesde.setEnabled(activo);
            btnDesde.setAlpha(activo ? 1f : 0.45f);
        }
        if (btnHasta != null) {
            btnHasta.setText("Hasta " + Ajustes.hora(Ajustes.silencioFin(this)));
            btnHasta.setEnabled(activo);
            btnHasta.setAlpha(activo ? 1f : 0.45f);
        }
    }

    private void actualizarResumen() {
        if (btnHoraResumen != null) {
            btnHoraResumen.setText(Ajustes.hora(Ajustes.resumenHora(this)));
            boolean activo = Ajustes.resumenActivo(this);
            btnHoraResumen.setEnabled(activo);
            btnHoraResumen.setAlpha(activo ? 1f : 0.45f);
        }
    }

    private EditText campoPin() {
        EditText e = new EditText(this);
        e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        e.setFilters(new InputFilter[]{new InputFilter.LengthFilter(4)});
        e.setHint("4 dígitos");
        return e;
    }

    private void revertirBloqueo() {
        actualizando = true;
        if (swBloqueo != null) swBloqueo.setChecked(false);
        actualizando = false;
    }

    private void activarBloqueo() {
        if (Ajustes.tienePin(this)) {
            Ajustes.setBloqueoActivo(this, true);
            return;
        }
        final EditText e = campoPin();
        new AlertDialog.Builder(this)
                .setTitle("Crear PIN")
                .setMessage("Elige un PIN de 4 dígitos")
                .setView(e)
                .setPositiveButton("Guardar", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int w) {
                        String pin = e.getText().toString();
                        if (pin.length() == 4) {
                            Ajustes.setPin(SettingsActivity.this, pin);
                            Ajustes.setBloqueoActivo(SettingsActivity.this, true);
                            Toast.makeText(SettingsActivity.this, "Bloqueo activado", Toast.LENGTH_SHORT).show();
                        } else {
                            Toast.makeText(SettingsActivity.this, "El PIN debe tener 4 dígitos", Toast.LENGTH_LONG).show();
                            revertirBloqueo();
                        }
                    }
                })
                .setNegativeButton("Cancelar", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int w) {
                        revertirBloqueo();
                    }
                })
                .show();
    }

    private void desactivarBloqueo() {
        final EditText e = campoPin();
        new AlertDialog.Builder(this)
                .setTitle("Desactivar bloqueo")
                .setMessage("Introduce tu PIN actual")
                .setView(e)
                .setPositiveButton("Aceptar", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int w) {
                        if (Ajustes.verificarPin(SettingsActivity.this, e.getText().toString())) {
                            Ajustes.setBloqueoActivo(SettingsActivity.this, false);
                        } else {
                            Toast.makeText(SettingsActivity.this, "PIN incorrecto", Toast.LENGTH_LONG).show();
                            revertirBloqueo();
                        }
                    }
                })
                .setNegativeButton("Cancelar", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int w) {
                        revertirBloqueo();
                    }
                })
                .show();
    }

    private void pedirPinNuevo() {
        if (!Ajustes.tienePin(this)) {
            activarBloqueo();
            return;
        }
        final EditText actual = campoPin();
        new AlertDialog.Builder(this)
                .setTitle("PIN actual")
                .setView(actual)
                .setPositiveButton("Continuar", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface d, int w) {
                        if (!Ajustes.verificarPin(SettingsActivity.this, actual.getText().toString())) {
                            Toast.makeText(SettingsActivity.this, "PIN incorrecto", Toast.LENGTH_LONG).show();
                            return;
                        }
                        final EditText nuevo = campoPin();
                        new AlertDialog.Builder(SettingsActivity.this)
                                .setTitle("Nuevo PIN")
                                .setMessage("4 dígitos")
                                .setView(nuevo)
                                .setPositiveButton("Guardar", new DialogInterface.OnClickListener() {
                                    @Override
                                    public void onClick(DialogInterface d2, int w2) {
                                        String pin = nuevo.getText().toString();
                                        if (pin.length() == 4) {
                                            Ajustes.setPin(SettingsActivity.this, pin);
                                            Toast.makeText(SettingsActivity.this, "PIN actualizado", Toast.LENGTH_SHORT).show();
                                        } else {
                                            Toast.makeText(SettingsActivity.this, "El PIN debe tener 4 dígitos", Toast.LENGTH_LONG).show();
                                        }
                                    }
                                })
                                .setNegativeButton("Cancelar", null)
                                .show();
                    }
                })
                .setNegativeButton("Cancelar", null)
                .show();
    }

    private void abrirAjustesNotificaciones() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                startActivity(i);
            } else {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                i.setData(Uri.parse("package:" + getPackageName()));
                startActivity(i);
            }
        } catch (Exception e) {
            try {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                i.setData(Uri.parse("package:" + getPackageName()));
                startActivity(i);
            } catch (Exception e2) {
                Toast.makeText(this, "Abre los ajustes de la app manualmente", Toast.LENGTH_LONG).show();
            }
        }
    }

    private void pedirBateria() {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            i.setData(Uri.parse("package:" + getPackageName()));
            startActivity(i);
        } catch (Exception e) {
            try {
                startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            } catch (Exception e2) {
                Toast.makeText(this, "Abre Ajustes → Batería manualmente", Toast.LENGTH_LONG).show();
            }
        }
    }

    private int dp(int v) {
        return (int) (getResources().getDisplayMetrics().density * v);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (swSilencio != null) swSilencio.setChecked(Ajustes.silencioActivo(this));
        if (swResumen != null) swResumen.setChecked(Ajustes.resumenActivo(this));
        if (swAlerta != null) swAlerta.setChecked(Ajustes.alertaActiva(this));
        if (swBloqueo != null) {
            actualizando = true;
            swBloqueo.setChecked(Ajustes.bloqueoActivo(this));
            actualizando = false;
        }
        actualizarSilencio();
        actualizarResumen();
    }
}
