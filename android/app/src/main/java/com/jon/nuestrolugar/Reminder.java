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
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.media.AudioAttributes;
import android.os.Build;
import android.text.format.DateFormat;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Date;

/**
 * Recordatorios de «Mi día»: la página deja la lista de los próximos y aquí se programa solo el que sigue.
 * Funcionan sin internet y con la app cerrada. La lista va cifrada con Keystore.
 * También cancela la alarma de racha que dejó una versión anterior.
 */
public class Reminder extends BroadcastReceiver {
    private static final String SUENA = "com.jon.nuestrolugar.RECORDATORIO";
    private static final String EJEMPLO = "com.jon.nuestrolugar.EJEMPLO";
    private static final String LISTA = "recordatorios";
    private static final String CANAL = "mi-dia-calma";
    private static final long[] VIBRA = {0, 500, 200, 500, 200, 800};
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
            JSONArray l = new JSONArray(json), antes = lista(c);
            // Los retrasados solo existen aquí: la página no los conoce.
            for (int i = 0; i < antes.length(); i++)
                if (antes.getJSONObject(i).has("p")) l.put(antes.getJSONObject(i));
            if (!Loc.sp(c).edit().putString(LISTA, SecureKey.encrypt(l.toString())).commit()) return false;
            programar(c);
            return true;
        } catch (Exception e) { return false; }
    }

    /** Vuelve a avisar en 5 minutos. */
    static synchronized boolean retrasar(Context c, String texto, String k) {
        if (texto == null || Priv.falta(c)) return false;
        try {
            JSONArray l = lista(c).put(new JSONObject().put("t", System.currentTimeMillis() + 5 * 60 * 1000L)
                    .put("x", texto).put("k", k).put("p", 1));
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
        long t = Long.MAX_VALUE;
        for (int i = 0; i < l.length(); i++) t = Math.min(t, l.optJSONObject(i).optLong("t"));
        poner(am, Math.max(t, System.currentTimeMillis() + 500), alarma(c));
    }

    private static void poner(AlarmManager am, long t, PendingIntent pi) {
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms())
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi);
        }
    }

    /** Muestra los que ya tocaban (hasta con un día de atraso, p. ej. con el celular apagado) y los quita de la lista. */
    private static void avisarVencidos(Context c, long ahora) throws Exception {
        JSONArray l = lista(c), quedan = new JSONArray();
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.getJSONObject(i);
            long t = o.getLong("t");
            if (t > ahora + 1000) quedan.put(o);
            else if (ahora - t < ATRASO) mostrar(c, o.optString("x", ""), o.optString("k", ""), t);
        }
        if (quedan.length() != l.length())
            Loc.sp(c).edit().putString(LISTA, SecureKey.encrypt(quedan.toString())).commit();
    }

    /** Deja un ejemplo para dentro de unos segundos (da tiempo de bloquear el celular). false si antes hay que dar el permiso. */
    static boolean ejemplo(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (nm == null || am == null) return false;
        if (Build.VERSION.SDK_INT >= 34 && !nm.canUseFullScreenIntent()) return false;
        poner(am, System.currentTimeMillis() + 10000, PendingIntent.getBroadcast(c, 13, new Intent(c, Reminder.class).setAction(EJEMPLO),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return true;
    }

    static String hora(Context c, long t) { return DateFormat.getTimeFormat(c).format(new Date(t)); }

    static Intent abrir(Context c, String seccion) {
        return new Intent(c, MainActivity.class).putExtra("ir", seccion)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    }

    private static Bitmap campana(Context c) {
        int n = Math.round(56 * c.getResources().getDisplayMetrics().density);
        Bitmap b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888);
        Drawable d = c.getDrawable(R.drawable.aviso_campana);
        d.setBounds(0, 0, n, n);
        d.draw(new Canvas(b));
        return b;
    }

    /** Con el celular bloqueado Android abre AvisoActivity a pantalla completa; si se está usando, llega como aviso normal. */
    private static void mostrar(Context c, String texto, String k, long t) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CANAL, "Avisos de «Mi día»", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Recordatorios, pendientes, hábitos y vencimientos");
            ch.setSound(Notif.snd(c, "calma"), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            ch.enableVibration(true);
            ch.setVibrationPattern(VIBRA);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            nm.createNotificationChannel(ch);
            // El sonido y la vibración de un canal no se pueden cambiar después de crearlo: los anteriores se reemplazan.
            nm.deleteNotificationChannel("recordatorios");
            nm.deleteNotificationChannel("mi-dia");
        }
        String tipo = "Recordatorio", seccion = "mirec";
        if ("pend".equals(k)) { tipo = "Pendiente"; seccion = "mipend"; }
        else if ("hab".equals(k)) { tipo = "Hábito"; seccion = "mihab"; }
        else if ("venc".equals(k)) { tipo = "Vencimiento"; seccion = "mivenc"; }
        int id = (texto + t).hashCode(), fijo = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        String detalle = tipo + ", " + hora(c, t);
        Intent pantalla = new Intent(c, AvisoActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .putExtra("texto", texto).putExtra("tipo", tipo).putExtra("k", k).putExtra("t", t).putExtra("id", id).putExtra("ir", seccion);
        RemoteViews grande = new RemoteViews(c.getPackageName(), R.layout.aviso_mi_dia_grande);
        grande.setTextViewText(R.id.aviso_texto, texto);
        grande.setTextViewText(R.id.aviso_tipo, detalle);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL)
                : new Notification.Builder(c).setPriority(Notification.PRIORITY_HIGH).setSound(Notif.snd(c, "calma")).setVibrate(VIBRA);
        b.setSmallIcon(R.drawable.ic_mi_dia).setLargeIcon(campana(c)).setColor(Color.parseColor("#4a5df9"))
                .setContentTitle(texto).setContentText(detalle)
                .setStyle(new Notification.DecoratedCustomViewStyle()).setCustomBigContentView(grande)
                .setVisibility(Notification.VISIBILITY_PRIVATE).setCategory(Notification.CATEGORY_REMINDER)
                .setWhen(t).setShowWhen(true).setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(c, id, abrir(c, seccion), fijo))
                .setFullScreenIntent(PendingIntent.getActivity(c, id, pantalla, fijo), true);
        nm.notify("rec", id, b.build());
    }

    @Override
    public void onReceive(Context c, Intent i) {
        // Solo la propia app (o la prueba del emulador) puede pedirlo: el receptor no está exportado.
        if (EJEMPLO.equals(i.getAction())) { mostrar(c, "Así llegan los avisos de «Mi día»", "rec", System.currentTimeMillis()); return; }
        if (!SUENA.equals(i.getAction())) { cancelLegacyAlarm(c); return; }
        synchronized (Reminder.class) {
            try { if (!Priv.falta(c)) avisarVencidos(c, System.currentTimeMillis()); } catch (Exception ignored) { }
            programar(c);
        }
    }
}
