package com.artedgar.panel;

import android.app.Activity;
import android.hardware.biometrics.BiometricPrompt;
import android.os.CancellationSignal;

@android.annotation.TargetApi(28)
public final class BiometricHelper {
    private BiometricHelper() { }

    public static CancellationSignal mostrar(final Activity activity, final Runnable alExito) {
        BiometricPrompt prompt = new BiometricPrompt.Builder(activity)
                .setTitle("Desbloquear")
                .setSubtitle("Usa tu huella")
                .setNegativeButton("Usar PIN", activity.getMainExecutor(),
                        new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface dialog, int which) {
                            }
                        })
                .build();

        CancellationSignal cancelacion = new CancellationSignal();
        prompt.authenticate(cancelacion, activity.getMainExecutor(),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        activity.runOnUiThread(alExito);
                    }
                });
        return cancelacion;
    }
}
