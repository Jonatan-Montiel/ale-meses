package com.jon.nuestrolugar;

import android.app.Activity;
import android.app.Application;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.StatusBarNotification;
import org.json.JSONObject;

import java.util.ArrayList;

class Notif {
    // v30: canal nuevo con el tono propio (el sonido de un canal no se puede cambiar después de crearlo)
    // avisos4: tono «Papoi» (raw/papoi.mp3) en lugar del anterior
    static final String CH = "avisos4", CH_ZB = "zumbido";
    private static final String AVISOS_GROUP = "nl-avisos";
    private static final int AVISOS_SUMMARY = 4200;
    static final String AVISO_DISMISSED = "com.jon.nuestrolugar.AVISO_DISMISSED";
    private static final Handler SUMMARY_HANDLER = new Handler(Looper.getMainLooper());
    private static Runnable pendingSummary;
    private static boolean watchingActivity;
    static final long[] VIB = {0, 250, 120, 250};
    static final long[] VIB_ZB = {0, 400, 150, 400, 150, 700};

    static Uri snd(Context c, String n) { return Uri.parse("android.resource://" + c.getPackageName() + "/raw/" + n); }

    static void channel(Context c) {
        if (Build.VERSION.SDK_INT >= 24 && c instanceof MainActivity) {
            try { watchActivity((MainActivity) c); } catch (Exception ignored) { }
        }
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm == null) return;
            android.media.AudioAttributes aa = new android.media.AudioAttributes.Builder()
                .setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            String quien = MainActivity.IS_JON ? "Ale" : "Jon";
            NotificationChannel ch = new NotificationChannel(CH, "Avisos de " + quien, NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Notitas, mensajes de voz y todo lo que te deje en nuestro lugar");
            ch.enableLights(true);
            ch.setLightColor(Color.parseColor("#e85d84"));
            ch.setSound(snd(c, "papoi"), aa);
            // v31: que también vibre (en modo vibrar el tono no suena y sin esto no se sentía nada)
            ch.enableVibration(true);
            ch.setVibrationPattern(VIB);
            nm.createNotificationChannel(ch);
            NotificationChannel z = new NotificationChannel(CH_ZB, "Zumbidos 📳", NotificationManager.IMPORTANCE_HIGH);
            z.setDescription("Cuando " + quien + " te manda un zumbido");
            z.enableVibration(true);
            z.setVibrationPattern(VIB_ZB);
            z.enableLights(true);
            z.setLightColor(Color.parseColor("#e85d84"));
            z.setSound(snd(c, "zumbido"), aa);
            nm.createNotificationChannel(z);
            for (String old : new String[]{"avisos", "avisos2", "avisos3"}) try { nm.deleteNotificationChannel(old); } catch (Exception ignored) { }
        }
    }

    /** Vibra fuerte (para el zumbido cuando la app está abierta). */
    static void vibrar(Context c) {
        try {
            android.os.Vibrator v;
            if (Build.VERSION.SDK_INT >= 31) v = ((android.os.VibratorManager) c.getSystemService(Context.VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator();
            else v = (android.os.Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null) return;
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(android.os.VibrationEffect.createWaveform(VIB_ZB, -1)); else v.vibrate(VIB_ZB, -1);
        } catch (Exception ignored) { }
    }

    static volatile boolean appVisible = false;

    /** Muestra un aviso de ntfy una sola vez (aunque llegue por la conexión y por la revisión periódica). */
    static synchronized void fromNtfy(Context c, JSONObject o) {
        SharedPreferences sp = c.getSharedPreferences("nl", Context.MODE_PRIVATE);
        String id = o.optString("id", "");
        String seen = sp.getString("seen", "");
        if (!id.isEmpty() && ("," + seen + ",").contains("," + id + ",")) return;
        String nseen = (id + "," + seen);
        if (nseen.length() > 600) nseen = nseen.substring(0, 600);
        sp.edit().putString("seen", nseen).putString("since", id.isEmpty() ? String.valueOf(System.currentTimeMillis() / 1000) : id).apply();
        String msg = o.optString("message", ""), title = o.optString("title", ""), tp = null;
        try { String ck = o.optString("click", ""); if (!ck.isEmpty()) tp = Uri.parse(ck).getQueryParameter("ir"); } catch (Exception ignored) { }
        // aviso cifrado con la llave de la página (nl1:…): ntfy.sh no ve el texto
        if (msg.startsWith("nl1:")) {
            try { JSONObject p = new JSONObject(Loc.dec(Loc.key(c), msg.substring(4))); title = p.optString("t", ""); msg = p.optString("m", ""); String r = p.optString("ir", ""); tp = r.isEmpty() ? null : r; }
            catch (Exception e) { title = ""; msg = "Tienes algo nuevo 💗"; tp = null; }
        }
        boolean zb = "zumbido".equals(tp);
        if (!zb) try { WidgetEstado.fromNtfy(c, tp, msg); } catch (Exception ignored) { }
        if (zb && appVisible) { vibrar(c); MainActivity.zumbidoEnPagina(); return; }
        if (appVisible) return; // ya lo está viendo en la página
        if (title.isEmpty()) title = "💗 Nuestro lugar";
        // a qué sección llevar al tocarla (…?ir=tipo, o dentro del aviso cifrado)
        String ir = (tp != null && tp.matches("[a-z]{2,20}")) ? "n:" + tp + "\n" + msg : null;
        if (zb) { showZb(c, id.hashCode(), title, msg, ir); return; }
        if ("extrano".equals(tp)) { showExtrano(c, sp, title, msg, ir); return; }
        show(c, id.hashCode(), title, msg, true, ir);
    }

    /** «Te extraño» seguidos: una sola notificación que suma las veces y solo suena la primera. */
    static final int EXTRANO_ID = 0x45787472;
    private static boolean onlyAlertOnce = false;

    static synchronized void showExtrano(Context c, SharedPreferences sp, String title, String msg, String ir) {
        boolean activa = false;
        try {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm != null) for (StatusBarNotification n : nm.getActiveNotifications()) if (n.getId() == EXTRANO_ID) { activa = true; break; }
        } catch (Exception ignored) { }
        long now = System.currentTimeMillis(), antes = sp.getLong("ex-in-t", 0);
        int n = (activa ? sp.getInt("ex-in-n", 0) : 0) + 1;
        sp.edit().putInt("ex-in-n", n).putLong("ex-in-t", now).apply();
        // solo calla si el anterior llegó hace poco: uno nuevo horas después vuelve a sonar
        boolean seguido = activa && now - antes >= 0 && now - antes < 10 * 60 * 1000L;
        String base = msg.replaceAll(" te extrañ.*$", " te extraña");
        String texto = n > 1 ? base + " · " + n + " veces" : msg;
        onlyAlertOnce = seguido;
        try { show(c, EXTRANO_ID, title, texto, true, ir); } finally { onlyAlertOnce = false; }
    }

    static void showZb(Context c, int id, String title, String msg, String ir) {
        channel(c);
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (ir != null) i.putExtra("ir", ir);
        PendingIntent pi = PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH_ZB) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat).setColor(Color.parseColor("#e85d84")).setContentTitle(title).setContentText(msg)
            .setAutoCancel(true).setContentIntent(pi).setCategory(Notification.CATEGORY_MESSAGE);
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH).setVibrate(VIB_ZB).setSound(snd(c, "zumbido"));
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(id, b.build());
    }

    static void show(Context c, int id, String title, String msg) { show(c, id, title, msg, false); }

    static void show(Context c, int id, String title, String msg, boolean actions) { show(c, id, title, msg, actions, null); }

    static synchronized void show(Context c, int id, String title, String msg, boolean actions, String ir) {
        channel(c);
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (ir != null) i.putExtra("ir", ir);
        PendingIntent pi = PendingIntent.getActivity(c, ir != null ? id : 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat)
                .setColor(Color.parseColor("#e85d84"))
                .setContentTitle(title)
                .setContentText(msg)
                .setStyle(new Notification.BigTextStyle().bigText(msg))
                .setAutoCancel(true)
                .setContentIntent(pi);
        if (onlyAlertOnce) b.setOnlyAlertOnce(true);
        try {
            b.setGroup(AVISOS_GROUP);
            if (Build.VERSION.SDK_INT >= 24) {
                Intent dismissed = new Intent(c, Action.class).setAction(AVISO_DISMISSED);
                b.setDeleteIntent(PendingIntent.getBroadcast(c, 0, dismissed, PendingIntent.FLAG_IMMUTABLE));
            }
        } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_LIGHTS).setVibrate(VIB).setSound(snd(c, "papoi"));
        if (actions) {
            String[][] A = {{"love", "❤️ Me encanta"}, {"extrano", "🥺 Te extraño"}};
            for (int k = 0; k < A.length; k++) {
                Intent ai = new Intent(c, Action.class).putExtra("act", A[k][0]).putExtra("nid", id);
                PendingIntent ap = PendingIntent.getBroadcast(c, id * 3 + k, ai, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                b.addAction(new Notification.Action.Builder(null, A[k][1], ap).build());
            }
        }
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) {
            nm.notify(id, b.build());
            refreshAvisos(c);
        }
    }

    private static void watchActivity(MainActivity activity) {
        if (watchingActivity) return;
        // Al abrir un aviso, el sistema aplica autoCancel sin enviar el deleteIntent.
        activity.getApplication().registerActivityLifecycleCallbacks(new Application.ActivityLifecycleCallbacks() {
            @Override public void onActivityResumed(Activity a) {
                if (a instanceof MainActivity) refreshAvisos(a);
            }
            @Override public void onActivityCreated(Activity a, Bundle state) { }
            @Override public void onActivityStarted(Activity a) { }
            @Override public void onActivityPaused(Activity a) { }
            @Override public void onActivityStopped(Activity a) { }
            @Override public void onActivitySaveInstanceState(Activity a, Bundle state) { }
            @Override public void onActivityDestroyed(Activity a) { }
        });
        watchingActivity = true;
    }

    static synchronized void refreshAvisos(Context c) {
        if (Build.VERSION.SDK_INT < 24) return;
        try {
            Context app = c.getApplicationContext();
            if (pendingSummary != null) SUMMARY_HANDLER.removeCallbacks(pendingSummary);
            pendingSummary = () -> updateAvisosSummary(app);
            // Dale tiempo al sistema de aplicar las altas y bajas antes de contarlas.
            SUMMARY_HANDLER.postDelayed(pendingSummary, 250);
        } catch (Exception ignored) { }
    }

    private static synchronized void updateAvisosSummary(Context c) {
        if (Build.VERSION.SDK_INT < 24) return;
        try {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm == null) return;
            ArrayList<StatusBarNotification> avisos = new ArrayList<>();
            boolean hasSummary = false;
            for (StatusBarNotification active : nm.getActiveNotifications()) {
                Notification n = active.getNotification();
                if (!AVISOS_GROUP.equals(n.getGroup())) continue;
                if (Build.VERSION.SDK_INT >= 26 && !CH.equals(n.getChannelId())) continue;
                if ((n.flags & Notification.FLAG_GROUP_SUMMARY) == 0) {
                    avisos.add(active);
                } else if (active.getId() == AVISOS_SUMMARY && AVISOS_GROUP.equals(active.getTag())) {
                    hasSummary = true;
                }
            }
            if (avisos.size() < 2) {
                // Conserva el resumen mientras quede un hijo: Android puede cancelarlos juntos.
                if (hasSummary && avisos.isEmpty()) {
                    nm.cancel(AVISOS_GROUP, AVISOS_SUMMARY);
                }
                return;
            }

            avisos.sort((a, b) -> Long.compare(b.getPostTime(), a.getPostTime()));
            String quien = MainActivity.IS_JON ? "Ale" : "Jon";
            String title = avisos.size() + " cosas nuevas de " + quien;
            Notification.InboxStyle inbox = new Notification.InboxStyle().setBigContentTitle(title);
            for (int j = 0; j < Math.min(5, avisos.size()); j++) {
                inbox.addLine(avisos.get(j).getNotification().extras.getCharSequence(Notification.EXTRA_TITLE));
            }
            Intent i = new Intent(c, MainActivity.class);
            i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH) : new Notification.Builder(c);
            b.setSmallIcon(R.drawable.ic_stat)
                .setColor(Color.parseColor("#e85d84"))
                .setContentTitle(title)
                .setStyle(inbox)
                .setGroup(AVISOS_GROUP)
                .setGroupSummary(true)
                .setOnlyAlertOnce(true)
                .setAutoCancel(true)
                .setContentIntent(pi);
            if (Build.VERSION.SDK_INT >= 26) b.setGroupAlertBehavior(Notification.GROUP_ALERT_CHILDREN);
            nm.notify(AVISOS_GROUP, AVISOS_SUMMARY, b.build());
        } catch (Exception ignored) { }
    }
}
