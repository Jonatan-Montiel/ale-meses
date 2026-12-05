package com.jon.nuestrolugar;

import android.app.Activity;
import android.app.Application;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.RemoteInput;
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
import android.text.TextUtils;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.UUID;

class Notif {
    // v30: canal nuevo con el tono propio (el sonido de un canal no se puede cambiar después de crearlo)
    // avisos4: tono «Papoi» (raw/papoi.mp3) en lugar del anterior
    static final String CH = "avisos4", CH_ZB = "zumbido";
    private static final String CH_SILENCIO = "silencio";
    private static final String CH_PEQUENOS = "avisos-pequenos";
    static final String JUNTAR_AVISOS = "juntar-avisos";
    private static final String IMPORTANTES_JON = "jon-imp";
    private static final LinkedHashSet<String> pruebasEntregadas = new LinkedHashSet<>();
    private static final int PEQUENOS_ID = 4201;
    private static final ArrayList<String> nuevosPequenos = new ArrayList<>();
    private static final java.util.Set<String> TIPOS_PEQUENOS = new java.util.HashSet<>(java.util.Arrays.asList(
            "like", "cancion", "plan", "aprender", "peli", "evento", "deseo", "receta", "reto",
            "insignia", "probable", "debo", "fotocom", "racha", "entrada", "sello", "termo", "animo"));
    private static final String AVISOS_LOG = "avisos-log";
    private static final String PENSE_SEEN = "pense-reply-seen";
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
            NotificationChannel quiet = new NotificationChannel(CH_SILENCIO,
                c.getString(R.string.canal_silencio), NotificationManager.IMPORTANCE_LOW);
            quiet.setSound(null, null);
            quiet.enableVibration(false);
            nm.createNotificationChannel(quiet);
            NotificationChannel pequenos = new NotificationChannel(CH_PEQUENOS,
                    c.getString(R.string.canal_avisos_pequenos), NotificationManager.IMPORTANCE_LOW);
            pequenos.setSound(null, null);
            pequenos.enableVibration(false);
            nm.createNotificationChannel(pequenos);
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

    static boolean setImportantes(SharedPreferences sp, String json) {
        if (json == null || json.length() > 2048) return false;
        try {
            JSONObject config = new JSONObject(json);
            for (Iterator<String> it = config.keys(); it.hasNext();) {
                String tipo = it.next();
                if (!tipo.matches("[a-z]{2,20}") || !Integer.valueOf(1).equals(config.opt(tipo))) return false;
            }
            sp.edit().putString(IMPORTANTES_JON, config.toString()).apply();
            return true;
        } catch (JSONException e) {
            return false;
        }
    }

    private static JSONObject importantesJon(SharedPreferences sp) {
        String json = sp.getString(IMPORTANTES_JON, null);
        if (json == null) return null;
        try { return new JSONObject(json); } catch (JSONException e) { return null; }
    }

    static boolean setSilencio(SharedPreferences sp, String json) {
        if (json == null) return false;
        try {
            JSONObject config = new JSONObject(json);
            if (!(config.opt("on") instanceof Boolean)
                    || minutos(config.opt("desde")) < 0 || minutos(config.opt("hasta")) < 0) return false;
            sp.edit().putString("silencio", config.toString()).apply();
            return true;
        } catch (JSONException e) {
            return false;
        }
    }

    private static int minutos(Object value) {
        if (!(value instanceof String)) return -1;
        String time = (String) value;
        if (!time.matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]")) return -1;
        return Integer.parseInt(time.substring(0, 2)) * 60 + Integer.parseInt(time.substring(3));
    }

    private static boolean enSilencio(Context c) {
        SharedPreferences sp = c.getSharedPreferences("nl", Context.MODE_PRIVATE);
        try {
            JSONObject config = new JSONObject(sp.getString("silencio", "{}"));
            if (!Boolean.TRUE.equals(config.opt("on"))) return false;
            int desde = minutos(config.opt("desde")), hasta = minutos(config.opt("hasta"));
            if (desde < 0 || hasta < 0) return false;
            Calendar now = Calendar.getInstance();
            int actual = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
            return desde <= hasta ? actual >= desde && actual < hasta : actual >= desde || actual < hasta;
        } catch (JSONException e) {
            return false;
        }
    }

    /** Devuelve hoy y los 13 días anteriores según el calendario local. */
    private static JSONObject avisosRecientes(SharedPreferences sp, Calendar dia, SimpleDateFormat formato)
            throws JSONException {
        JSONObject guardado;
        try {
            guardado = new JSONObject(sp.getString(AVISOS_LOG, "{}"));
        } catch (JSONException e) {
            guardado = new JSONObject();
        }
        JSONObject reciente = new JSONObject();
        Calendar fecha = (Calendar) dia.clone();
        for (int i = 0; i < 14; i++) {
            String clave = formato.format(fecha.getTime());
            JSONObject conteo = guardado.optJSONObject(clave);
            if (conteo != null) reciente.put(clave, conteo);
            fecha.add(Calendar.DAY_OF_YEAR, -1);
        }
        return reciente;
    }

    static synchronized String avisosLog(SharedPreferences sp) {
        try {
            return avisosRecientes(sp, Calendar.getInstance(), new SimpleDateFormat("yyyy-MM-dd", Locale.US)).toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    private static void registrarAviso(SharedPreferences sp, String tipo) {
        try {
            Calendar hoy = Calendar.getInstance();
            SimpleDateFormat formato = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            JSONObject log = avisosRecientes(sp, hoy, formato);
            String fecha = formato.format(hoy.getTime());
            JSONObject conteo = log.optJSONObject(fecha);
            if (conteo == null) conteo = new JSONObject();
            conteo.put(tipo, conteo.optInt(tipo) + 1);
            log.put(fecha, conteo);
            sp.edit().putString(AVISOS_LOG, log.toString()).apply();
        } catch (JSONException ignored) { }
    }

    /** Muestra un aviso de ntfy una sola vez (aunque llegue por la conexión y por la revisión periódica). */
    static synchronized void fromNtfy(Context c, JSONObject o) {
        SharedPreferences sp = c.getSharedPreferences("nl", Context.MODE_PRIVATE);
        String id = o.optString("id", "");
        String seen = sp.getString("seen", "");
        if (!id.isEmpty() && ("," + seen + ",").contains("," + id + ",")) return;
        String msg = o.optString("message", ""), title = o.optString("title", ""), tp = null, replyId = null;
        boolean prueba = false, pense = false;
        try { String ck = o.optString("click", ""); if (!ck.isEmpty()) tp = Uri.parse(ck).getQueryParameter("ir"); } catch (Exception ignored) { }
        // aviso cifrado con la llave de la página (nl1:…): ntfy.sh no ve el texto
        if (msg.startsWith("nl1:")) {
            try {
                JSONObject p = new JSONObject(Loc.dec(Loc.key(c), msg.substring(4)));
                title = p.optString("t", "");
                msg = p.optString("m", "");
                String r = p.optString("ir", "");
                tp = r.isEmpty() ? null : r;
                pense = "pense".equals(r);
                if (pense) {
                    String rid = p.optString("replyId", "");
                    if (Action.validReplyId(rid)) replyId = rid;
                }
                prueba = MainActivity.IS_JON && Boolean.TRUE.equals(p.opt("prueba"));
            }
            catch (Exception e) { title = ""; msg = "Tienes algo nuevo 💗"; tp = null; }
        }
        if (prueba && !id.isEmpty()) {
            if (!pruebasEntregadas.add(id)) return;
            if (pruebasEntregadas.size() > 32) pruebasEntregadas.remove(pruebasEntregadas.iterator().next());
        }
        // La prueba avanza el cursor de ntfy, pero queda fuera de «seen» y del historial.
        SharedPreferences.Editor cursor = sp.edit()
                .putString("since", id.isEmpty() ? String.valueOf(System.currentTimeMillis() / 1000) : id);
        if (prueba) {
            cursor.apply();
            show(c, id.hashCode(), title.isEmpty() ? "💗 Nuestro lugar" : title, msg, false, null, false, true, false);
            return;
        }
        String nseen = id + "," + seen;
        cursor.putString("seen", nseen.length() > 600 ? nseen.substring(0, 600) : nseen);
        if (replyId != null) {
            LinkedHashSet<String> replies = new LinkedHashSet<>(
                    Arrays.asList(TextUtils.split(sp.getString(PENSE_SEEN, ""), ",")));
            if (!replies.add(replyId)) {
                cursor.apply();
                return;
            }
            if (replies.size() > 50) replies.remove(replies.iterator().next());
            cursor.putString(PENSE_SEEN, TextUtils.join(",", replies));
        }
        cursor.apply();

        boolean zb = "zumbido".equals(tp);
        JSONObject importantes = MainActivity.IS_JON && tp != null ? importantesJon(sp) : null;
        boolean pequeno = importantes != null && !importantes.has(tp);
        registrarAviso(sp, tp == null || tp.isEmpty() ? "otro" : tp);
        if (zb && appVisible) {
            if (!pequeno && !enSilencio(c)) vibrar(c);
            MainActivity.zumbidoEnPagina();
            return;
        }
        if (appVisible) return; // ya lo está viendo en la página
        if (title.isEmpty()) title = "💗 Nuestro lugar";
        // a qué sección llevar al tocarla (…?ir=tipo, o dentro del aviso cifrado)
        String ir = (tp != null && tp.matches("[a-z]{2,20}"))
                ? "n:" + tp + "\n" + (replyId == null ? "" : replyId + "\n") + msg : null;
        boolean juntar = importantes != null ? pequeno : tp != null && TIPOS_PEQUENOS.contains(tp);
        if (!pense && juntar && sp.getBoolean(JUNTAR_AVISOS, true)) {
            agregarPequeno(c, title);
            return;
        }
        if ("chat".equals(tp)) ir = "chat";
        if (zb) { showZb(c, id.hashCode(), title, msg, ir, pequeno); return; }
        if ("extrano".equals(tp)) { showExtrano(c, sp, title, msg, ir, pequeno); return; }
        show(c, id.hashCode(), title, msg, true, ir, pequeno, false, pense);
    }

    static synchronized boolean setJuntarAvisos(Context c, boolean on) {
        if (!Loc.sp(c).edit().putBoolean(JUNTAR_AVISOS, on).commit()) return false;
        if (!on) clearPequenos(c);
        return true;
    }

    static synchronized void clearPequenos(Context c) {
        nuevosPequenos.clear();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.cancel(CH_PEQUENOS, PEQUENOS_ID);
    }

    private static void agregarPequeno(Context c, String title) {
        if (nuevosPequenos.isEmpty()) {
            Context app = c.getApplicationContext();
            SUMMARY_HANDLER.postDelayed(() -> mostrarPequenos(app), 250);
        }
        nuevosPequenos.add(title);
    }

    private static synchronized void mostrarPequenos(Context c) {
        if (nuevosPequenos.isEmpty()) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) { nuevosPequenos.clear(); return; }
        channel(c);
        int total = nuevosPequenos.size();
        CharSequence[] previos = null;
        for (StatusBarNotification active : nm.getActiveNotifications()) {
            if (active.getId() != PEQUENOS_ID || !CH_PEQUENOS.equals(active.getTag())) continue;
            Notification n = active.getNotification();
            total += n.number;
            previos = n.extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);
            break;
        }
        String quien = MainActivity.IS_JON ? "Ale" : "Jon";
        String title = c.getResources().getQuantityString(R.plurals.avisos_pequenos, total, total, quien);
        Notification.InboxStyle inbox = new Notification.InboxStyle().setBigContentTitle(title);
        int lineas = 0;
        for (int i = nuevosPequenos.size() - 1; i >= 0 && lineas < 5; i--, lineas++) {
            inbox.addLine(nuevosPequenos.get(i));
        }
        if (previos != null) for (int i = 0; i < previos.length && lineas < 5; i++, lineas++) {
            inbox.addLine(previos[i]);
        }
        nuevosPequenos.clear();
        Intent open = new Intent(c, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, PEQUENOS_ID, open, PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(c, enSilencio(c) ? CH_SILENCIO : CH_PEQUENOS)
                : new Notification.Builder(c).setPriority(Notification.PRIORITY_LOW);
        nm.notify(CH_PEQUENOS, PEQUENOS_ID, b.setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(title).setStyle(inbox).setNumber(total)
                .setAutoCancel(true).setOnlyAlertOnce(true).setContentIntent(pi).build());
    }

    static synchronized void chatSending(Context c, int id, String replyId) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        Intent open = new Intent(c, MainActivity.class).putExtra("ir", "chat")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(c, CH_SILENCIO) : new Notification.Builder(c);
        Bundle extras = new Bundle();
        extras.putString("reply-id", replyId);
        nm.notify(id, b.setSmallIcon(R.drawable.ic_stat).setContentTitle(c.getString(R.string.app_name))
                .setContentText(c.getText(R.string.chat_sending)).setOnlyAlertOnce(true)
                .setGroup(AVISOS_GROUP).setAutoCancel(true).setContentIntent(pi).addExtras(extras).build());
        refreshAvisos(c);
    }

    static synchronized void chatSent(Context c, String replyId) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        for (StatusBarNotification active : nm.getActiveNotifications()) {
            if (replyId.equals(active.getNotification().extras.getString("reply-id"))) {
                nm.cancel(active.getId());
            }
        }
        refreshAvisos(c);
    }

    /** «Te extraño» seguidos: una sola notificación que suma las veces y solo suena la primera. */
    static final int EXTRANO_ID = 0x45787472;
    private static boolean onlyAlertOnce = false;

    private static synchronized void showExtrano(Context c, SharedPreferences sp, String title, String msg, String ir, boolean pequeno) {
        boolean activa = false;
        try {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm != null) for (StatusBarNotification n : nm.getActiveNotifications()) if (n.getId() == EXTRANO_ID) { activa = true; break; }
        } catch (Exception ignored) { }
        long now = System.currentTimeMillis(), antes = sp.getLong("ex-in-t", 0);
        int n = (activa ? sp.getInt("ex-in-n", 0) : 0) + 1;
        long gen = sp.getLong("ex-gen", 0L) + 1;
        sp.edit().putInt("ex-in-n", n).putLong("ex-in-t", now).putLong("ex-gen", gen).apply();
        // solo calla si el anterior llegó hace poco: uno nuevo horas después vuelve a sonar
        boolean seguido = activa && now - antes >= 0 && now - antes < 10 * 60 * 1000L;
        String base = msg.replaceAll(" te extrañ.*$", " te extraña");
        String texto = n > 1 ? base + " · " + n + " veces" : msg;
        onlyAlertOnce = seguido;
        try { show(c, EXTRANO_ID, title, texto, true, ir, pequeno, false, false); } finally { onlyAlertOnce = false; }
    }

    private static void showZb(Context c, int id, String title, String msg, String ir, boolean pequeno) {
        channel(c);
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (ir != null) i.putExtra("ir", ir);
        PendingIntent pi = PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        boolean silencio = enSilencio(c);
        String canal = pequeno ? CH_PEQUENOS : CH_ZB;
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(c, silencio ? CH_SILENCIO : canal) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat).setColor(Color.parseColor("#e85d84")).setContentTitle(title).setContentText(msg)
            .setAutoCancel(true).setContentIntent(pi).setCategory(Notification.CATEGORY_MESSAGE);
        if (Build.VERSION.SDK_INT < 26) {
            if (pequeno) b.setPriority(Notification.PRIORITY_LOW);
            else if (!silencio) b.setPriority(Notification.PRIORITY_HIGH).setVibrate(VIB_ZB).setSound(snd(c, "zumbido"));
        }
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(id, b.build());
    }

    static void show(Context c, int id, String title, String msg) { show(c, id, title, msg, false); }

    static void show(Context c, int id, String title, String msg, boolean actions) { show(c, id, title, msg, actions, null, false, false, false); }

    private static synchronized void show(Context c, int id, String title, String msg, boolean actions, String ir, boolean pequeno, boolean prueba, boolean pense) {
        channel(c);
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (ir != null) i.putExtra("ir", ir);
        PendingIntent pi = PendingIntent.getActivity(c, ir != null ? id : 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        boolean silencio = enSilencio(c);
        String canal = pequeno ? CH_PEQUENOS : CH;
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(c, silencio ? CH_SILENCIO : canal) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat)
                .setColor(Color.parseColor("#e85d84"))
                .setContentTitle(title)
                .setContentText(msg)
                .setStyle(new Notification.BigTextStyle().bigText(msg))
                .setAutoCancel(true)
                .setContentIntent(pi);
        if (onlyAlertOnce) b.setOnlyAlertOnce(true);
        try {
            if (!pequeno && !prueba) b.setGroup(AVISOS_GROUP);
            if (!prueba && Build.VERSION.SDK_INT >= 24) {
                Intent dismissed = new Intent(c, Action.class).setAction(AVISO_DISMISSED);
                b.setDeleteIntent(PendingIntent.getBroadcast(c, 0, dismissed, PendingIntent.FLAG_IMMUTABLE));
            }
        } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT < 26) {
            if (pequeno) b.setPriority(Notification.PRIORITY_LOW);
            else if (!silencio) b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_LIGHTS).setVibrate(VIB).setSound(snd(c, "papoi"));
        }
        if (actions && "chat".equals(ir)) {
            CharSequence label = c.getText(R.string.chat_reply);
            Intent reply = new Intent(c, ChatReplyActivity.class).putExtra("nid", id);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
            PendingIntent action = PendingIntent.getActivity(c, id, reply, flags);
            Notification.Action.Builder answer = new Notification.Action.Builder(null, label, action)
                    .addRemoteInput(new RemoteInput.Builder(ChatReplyActivity.TEXT).setLabel(label).build());
            if (Build.VERSION.SDK_INT >= 28) answer.setSemanticAction(Notification.Action.SEMANTIC_ACTION_REPLY);
            if (Build.VERSION.SDK_INT >= 31) answer.setAuthenticationRequired(true);
            b.addAction(answer.build());
        }
        if (actions) {
            String[][] A = pense
                ? new String[][] {{"pense", c.getString(R.string.pense_yo_tambien)}, {"love", "❤️ Me encanta"}, {"extrano", "🥺 Te extraño"}}
                : id == EXTRANO_ID
                ? new String[][] {{"tambien", c.getString(R.string.aviso_yo_tambien)}, {"tequiero", c.getString(R.string.aviso_te_quiero)}}
                : new String[][] {{"love", "❤️ Me encanta"}, {"extrano", "🥺 Te extraño"}};
            for (int k = 0; k < A.length; k++) {
                Intent ai = new Intent(c, Action.class).putExtra("act", A[k][0]).putExtra("nid", id);
                if ("pense".equals(A[k][0])) ai.putExtra("replyId", "android:" + UUID.randomUUID());
                if (id == EXTRANO_ID) {
                    long gen = Loc.sp(c).getLong("ex-gen", 0L);
                    ai.putExtra("gen", gen).setData(Uri.parse("nl-action:extrano/" + gen));
                }
                PendingIntent ap = PendingIntent.getBroadcast(c, id * 3 + k, ai, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                b.addAction(new Notification.Action.Builder(null, A[k][1], ap).build());
            }
        }
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) {
            nm.notify(id, b.build());
            if (!prueba) refreshAvisos(c);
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
                if (Build.VERSION.SDK_INT >= 26 && !CH.equals(n.getChannelId())
                        && !CH_SILENCIO.equals(n.getChannelId())) continue;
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
