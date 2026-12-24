package com.jon.nuestrolugar;

import android.app.Activity;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.widget.TextView;

/** Aviso de «Mi día» a pantalla completa, sobre el bloqueo. Solo enseña ese aviso; para ver lo demás hay que desbloquear. */
public class AvisoActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT < 27)
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        setContentView(R.layout.aviso_pantalla);
        findViewById(R.id.aviso_cerrar).setOnClickListener(v -> cerrar());
        findViewById(R.id.aviso_abrir).setOnClickListener(v -> abrir());
        pintar();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        pintar();
    }

    private void pintar() {
        Intent i = getIntent();
        ((TextView) findViewById(R.id.aviso_hora)).setText(Reminder.hora(this, i.getLongExtra("t", System.currentTimeMillis())));
        ((TextView) findViewById(R.id.aviso_tipo)).setText(i.getStringExtra("tipo"));
        ((TextView) findViewById(R.id.aviso_texto)).setText(i.getStringExtra("texto"));
    }

    private void cerrar() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) nm.cancel("rec", getIntent().getIntExtra("id", 0));
        finish();
    }

    private void abrir() {
        KeyguardManager km = getSystemService(KeyguardManager.class);
        if (Build.VERSION.SDK_INT < 26 || km == null || !km.isKeyguardLocked()) { entrar(); return; }
        km.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
            @Override public void onDismissSucceeded() { entrar(); }
        });
    }

    private void entrar() {
        startActivity(Reminder.abrir(this, getIntent().getStringExtra("ir")));
        cerrar();
    }
}
