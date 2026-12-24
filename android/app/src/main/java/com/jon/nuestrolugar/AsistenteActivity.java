package com.jon.nuestrolugar;

import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;

/** Asistente del widget: la misma página, transparente sobre la pantalla de inicio. Oye, enseña el formulario y se cierra. */
public class AsistenteActivity extends MainActivity {
    /** Al cerrarse queda un momento sin verse, para que la página termine de enviar lo que se guardó. */
    private static final long GRACIA = 60 * 1000L;
    private final Handler reloj = new Handler(Looper.getMainLooper());
    private final Runnable terminar = this::finish;

    @Override
    boolean flota() { return true; }

    @Override
    void flotaFin(String mensaje) {
        if (isFinishing()) return;
        if (mensaje != null && !mensaje.isEmpty()) Toast.makeText(getApplicationContext(), mensaje, Toast.LENGTH_LONG).show();
        moveTaskToBack(true);
    }

    @Override
    void flotaApp() {
        if (isFinishing()) return;
        startActivity(new Intent(this, MainActivity.class).setAction("asistente").putExtra("ir", "asistente").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }

    @Override
    protected void onStart() {
        super.onStart();
        reloj.removeCallbacks(terminar);
    }

    @Override
    protected void onStop() {
        super.onStop();
        reloj.postDelayed(terminar, GRACIA);
    }

    @Override
    protected void onDestroy() {
        reloj.removeCallbacks(terminar);
        super.onDestroy();
        if (wv != null) wv.destroy();
    }

    @Override
    public void onBackPressed() { flotaFin(""); }
}
