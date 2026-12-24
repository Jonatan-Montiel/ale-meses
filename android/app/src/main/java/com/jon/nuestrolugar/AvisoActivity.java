package com.jon.nuestrolugar;

import android.app.Activity;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.Intent;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.TextView;
import android.widget.Toast;

/** Aviso de «Mi día» a pantalla completa, sobre el bloqueo. Solo enseña ese aviso; para ver lo demás hay que desbloquear. */
public class AvisoActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT < 27)
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        setContentView(R.layout.aviso_pantalla);
        arrastrar(findViewById(R.id.aviso_campana));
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

    /** La campana se arrastra: arriba apaga, abajo retrasa 5 minutos. Si se suelta a medio camino regresa y no pasa nada. */
    private void arrastrar(View campana) {
        TextView apagar = findViewById(R.id.aviso_apagar), retrasar = findViewById(R.id.aviso_retrasar);
        float dp = getResources().getDisplayMetrics().density, arriba = -108 * dp, abajo = 74 * dp;
        float[] inicio = new float[1];
        int[] elegido = new int[1];
        campana.setOnTouchListener((v, e) -> {
            int accion = e.getActionMasked();
            if (accion == MotionEvent.ACTION_DOWN) {
                v.animate().cancel();
                inicio[0] = e.getRawY() - v.getTranslationY();
            } else if (accion == MotionEvent.ACTION_MOVE) {
                float y = Math.max(arriba, Math.min(abajo, e.getRawY() - inicio[0]));
                v.setTranslationY(y);
                int nuevo = y <= arriba * .7f ? R.id.aviso_apagar : y >= abajo * .8f ? R.id.aviso_retrasar : 0;
                if (nuevo != elegido[0]) {
                    elegido[0] = nuevo;
                    marcar(apagar, retrasar, nuevo);
                    if (nuevo != 0) v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
                }
            } else if (accion == MotionEvent.ACTION_UP || accion == MotionEvent.ACTION_CANCEL) {
                boolean hecho = accion == MotionEvent.ACTION_UP && elegido[0] != 0 && hacer(elegido[0]);
                elegido[0] = 0;
                if (!hecho) {
                    marcar(apagar, retrasar, 0);
                    v.animate().translationY(0).setDuration(180);
                }
            }
            return true;
        });
        // Con TalkBack no se puede arrastrar: las dos opciones salen en su menú de acciones.
        campana.setAccessibilityDelegate(new View.AccessibilityDelegate() {
            @Override public void onInitializeAccessibilityNodeInfo(View v, AccessibilityNodeInfo n) {
                super.onInitializeAccessibilityNodeInfo(v, n);
                n.addAction(new AccessibilityNodeInfo.AccessibilityAction(R.id.aviso_apagar, getString(R.string.aviso_apagar)));
                n.addAction(new AccessibilityNodeInfo.AccessibilityAction(R.id.aviso_retrasar, getString(R.string.aviso_retrasar)));
            }
            @Override public boolean performAccessibilityAction(View v, int accion, Bundle b) {
                if (accion == R.id.aviso_apagar || accion == R.id.aviso_retrasar) return hacer(accion);
                return super.performAccessibilityAction(v, accion, b);
            }
        });
    }

    private static void marcar(TextView apagar, TextView retrasar, int elegido) {
        boolean a = elegido == R.id.aviso_apagar, r = elegido == R.id.aviso_retrasar;
        apagar.setActivated(a);
        apagar.setTextColor(a ? 0xff171c3d : 0xffffffff);
        apagar.setAlpha(r ? .35f : 1);
        retrasar.setTextColor(r ? 0xffffffff : 0xffd5daff);
        retrasar.setTypeface(null, r ? Typeface.BOLD : Typeface.NORMAL);
        retrasar.setAlpha(a ? .35f : 1);
    }

    private boolean hacer(int elegido) {
        if (elegido == R.id.aviso_retrasar) {
            if (!Reminder.retrasar(this, getIntent().getStringExtra("texto"), getIntent().getStringExtra("k"))) {
                Toast.makeText(this, "No se pudo retrasar el aviso", Toast.LENGTH_LONG).show();
                return false;
            }
            Toast.makeText(this, "Te aviso otra vez en 5 minutos", Toast.LENGTH_SHORT).show();
        }
        cerrar();
        return true;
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
