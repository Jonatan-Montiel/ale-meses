package com.jon.nuestrolugar;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Recordatorios de «Mi día»: la página deja la lista de los próximos y aquí se programa solo el que sigue.
 * Funcionan sin internet y con la app cerrada. La lista va cifrada con Keystore.
 * También cancela la alarma de racha que dejó una versión anterior.
 */
public class Reminder extends BroadcastReceiver {
    private static final String SUENA = "com.jon.nuestrolugar.RECORDATORIO";
    private static final String LISTA = "recordatorios";
    private static final String CANAL = "recordatorios";
    private static final long ATRASO = 24 * 60 * 60 * 1000L;

    static void cancelLegacyAlarm(Context c) {
        PendingIntent pi = PendingIntent.getBroadcast(c, 9, new Intent(c, Reminder.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_NO_CREATE);
        if (pi == null) return;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am != null) am.cancel(pi);
        pi.cancel();
    }

    private static PendingIntent alarma(Context c) {
        return PendingIntent.getBroadcast(c, 11, new Intent(c, Reminder.class).setAction(SUENA),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static JSONArray lista(Context c) {
        String enc = Loc.sp(c).getString(LISTA, "");
        if (enc.isEmpty()) return new JSONArray();
        try { return new JSONArray(SecureKey.decrypt(enc)); } catch (Exception e) { return new JSONArray(); }
    }

    static synchronized boolean guardar(Context c, String json) {
        if (json == null || json.length() > 200000 || Priv.falta(c)) return false;
        try {
            // Lo que ya tocaba y aún no suena no se pierde al recibir la lista nueva.
            avisarVencidos(c, System.currentTimeMillis());
            JSONArray l = new JSONArray(json);
            if (!Loc.sp(c).edit().putString(LISTA, SecureKey.encrypt(l.toString())).commit()) return false;
            programar(c);
            return true;
        } catch (Exception e) { return false; }
    }

    /** Quita la lista (en el editor recibido) y la alarma pendiente. */
    static void borrar(Context c, SharedPreferences.Editor e) {
        e.remove(LISTA);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am != null) am.cancel(alarma(c));
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) for (android.service.notification.StatusBarNotification n : nm.getActiveNotifications())
            if ("rec".equals(n.getTag())) nm.cancel("rec", n.getId());
    }

    static synchronized void programar(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        JSONArray l = lista(c);
        if (am == null) return;
        if (l.length() == 0) { am.cancel(alarma(c)); return; }
        long t = Math.max(l.optJSONObject(0).optLong("t"), System.currentTimeMillis() + 500);
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms())
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, alarma(c));
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, alarma(c));
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, alarma(c));
        }
    }

    /** Muestra los que ya tocaban (hasta con un día de atraso, p. ej. con el celular apagado) y los quita de la lista. */
    private static void avisarVencidos(Context c, long ahora) throws Exception {
        JSONArray l = lista(c), quedan = new JSONArray();
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.getJSONObject(i);
            long t = o.getLong("t");
            if (t > ahora + 1000) quedan.put(o);
            else if (ahora - t < ATRASO) mostrar(c, o.optString("x", ""), t);
        }
        if (quedan.length() != l.length())
            Loc.sp(c).edit().putString(LISTA, SecureKey.encrypt(quedan.toString())).commit();
    }

    private static void mostrar(Context c, String texto, long t) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CANAL, "Mis recordatorios", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Lo que programas en «Mi día»");
            ch.enableVibration(true);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            nm.createNotificationChannel(ch);
        }
        Intent abrir = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL)
                : new Notification.Builder(c).setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        b.setSmallIcon(R.drawable.ic_stat).setColor(Color.parseColor("#e85d84"))
                .setContentTitle(texto).setContentText("Recordatorio de «Mi día»")
                .setStyle(new Notification.BigTextStyle().bigText("Recordatorio de «Mi día»"))
                .setVisibility(Notification.VISIBILITY_PRIVATE).setCategory(Notification.CATEGORY_REMINDER)
                .setWhen(t).setShowWhen(true).setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(c, 12, abrir, PendingIntent.FLAG_IMMUTABLE));
        nm.notify("rec", (texto + t).hashCode(), b.build());
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (!SUENA.equals(i.getAction())) { cancelLegacyAlarm(c); return; }
        synchronized (Reminder.class) {
            try { if (!Priv.falta(c)) avisarVencidos(c, System.currentTimeMillis()); } catch (Exception ignored) { }
            programar(c);
        }
    }
}
