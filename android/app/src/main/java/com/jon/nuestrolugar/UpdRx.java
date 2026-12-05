package com.jon.nuestrolugar;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.util.Log;

/** Resultado de la instalación de PackageInstaller (la sesión la crea Updater.installApk). */
public class UpdRx extends BroadcastReceiver {
    static String motivo(int st, String msg) {
        String m = msg == null ? "" : msg.trim();
        String t;
        switch (st) {
            case PackageInstaller.STATUS_FAILURE_BLOCKED: t = "El celular bloqueó la instalación (revisa «Instalar apps desconocidas» o el control parental)."; break;
            case PackageInstaller.STATUS_FAILURE_CONFLICT: t = "Choca con la versión instalada (firma distinta)."; break;
            case PackageInstaller.STATUS_FAILURE_INCOMPATIBLE: t = "La versión nueva no es compatible con este celular."; break;
            case PackageInstaller.STATUS_FAILURE_INVALID: t = "El archivo descargado no es válido."; break;
            case PackageInstaller.STATUS_FAILURE_STORAGE: t = "No hay espacio suficiente en el celular."; break;
            default: t = "El instalador del sistema falló (código " + st + ")."; break;
        }
        return m.isEmpty() ? t : t + " " + (m.length() > 120 ? m.substring(0, 120) : m);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onReceive(Context c, Intent i) {
        try {
            int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            String msg = i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            boolean silent = i.getBooleanExtra("silent", false);
            Log.i(Updater.T, "resultado de la instalación: " + st + " " + msg);
            SharedPreferences sp = Loc.sp(c);
            int sid = i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, i.getIntExtra("sid", -1));
            // Una sesión abandonada al reintentar puede responder después de la nueva.
            if (sid < 0 || sid != sp.getInt("upd-sid", -2)) return;
            Updater.resolved(sid);
            if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                // El sistema pide confirmar (flujo con un toque, o no quiso instalar en silencio: la próxima vez ya no se intenta en silencio para esta versión).
                sp.edit().putInt("upd-n", 2).putInt("upd-pua", sid).apply();
                Intent conf = Build.VERSION.SDK_INT >= 33 ? i.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class) : (Intent) i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (conf == null) {
                    Updater.failFront(c, "El sistema no mandó la pantalla de confirmación.");
                    return;
                }
                Updater.rec(c, "esperando que confirmes en el instalador", null);
                Updater.phase(c, "instalando", "");
                Updater.available(c, sp.getLong("upd-cv", 0));
                // Desde el receptor solo se abre la confirmación si hay una Activity a la vista.
                MainActivity a = MainActivity.cur;
                if (a != null) {
                    try { a.startActivity(conf); }
                    catch (Throwable t) {
                        Log.i(Updater.T, "no se pudo abrir la confirmación: " + t);
                        Updater.failFront(c, "No pude abrir la confirmación de Android. Intenta de nuevo.");
                    }
                } else Updater.notifyConfirm(c);
            } else if (st == PackageInstaller.STATUS_SUCCESS) {
                Updater.rec(c, "instalada", null);
                Updater.phase(c, "", "");
            } else if (Updater.samsungBlock(c, i, st, msg)) {
                Updater.onSamsungBlock(c, silent, "estado " + st + (msg == null || msg.isEmpty() ? "" : " · " + (msg.length() > 120 ? msg.substring(0, 120) : msg)));
            } else if (st == PackageInstaller.STATUS_FAILURE_ABORTED) {
                Updater.rec(c, "instalación cancelada", msg);
                if (silent) {
                    sp.edit().putInt("upd-n", 2).apply();
                    Updater.phase(c, "", "");
                } else {
                    Updater.phase(c, "error", "Cancelaste la instalación. Cuando quieras, intenta de nuevo.");
                }
            } else {
                String m = motivo(st, msg);
                if (silent) { sp.edit().putInt("upd-n", 2).apply(); Updater.rec(c, "falló la instalación automática", m); } // la próxima vez que abra sale el aviso normal
                else Updater.failFront(c, m);
            }
        } catch (Throwable t) { Log.i(Updater.T, "UpdRx: " + t); }
    }
}
