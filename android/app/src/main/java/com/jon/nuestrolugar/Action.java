package com.jon.nuestrolugar;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

/** Respuestas desde las notificaciones, sin abrir la app. */
public class Action extends BroadcastReceiver {
    private static final Set<String> IN_FLIGHT = Collections.synchronizedSet(new HashSet<>());
    private static final int RESPONSE_FAILED_ID = 0x52737046;
    private static final String PENSE_QUEUE = "pense-replies";

    @Override
    public void onReceive(final Context c, Intent i) {
        if (Notif.AVISO_DISMISSED.equals(i.getAction())) {
            Notif.refreshAvisos(c);
            return;
        }
        final String act = i.getStringExtra("act");
        int nid = i.getIntExtra("nid", 0);
        long gen = i.getLongExtra("gen", -1L);
        final PendingResult pr = goAsync();
        final String key = nid + ":" + act;
        if (!IN_FLIGHT.add(key)) {
            pr.finish();
            return;
        }
        send(c, act, i.getStringExtra("replyId"), () -> {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm != null) {
                if (nid == Notif.EXTRANO_ID) {
                    synchronized (Notif.class) {
                        if (gen == Loc.sp(c).getLong("ex-gen", 0L)) nm.cancel(nid);
                    }
                } else {
                    nm.cancel(nid);
                }
            }
            Notif.refreshAvisos(c);
        }, () -> {
            IN_FLIGHT.remove(key);
            pr.finish();
        });
    }

    /** Envía una respuesta al otro (también lo usa el widget). */
    static void send(Context c, String act, Runnable done) {
        send(c, act, null, null, done);
    }

    private static void send(Context c, String act, String replyId, Runnable onSuccess, Runnable done) {
        new Thread(() -> {
            try {
                SharedPreferences sp = Loc.sp(c);
                String tipo = tipoAviso(act);
                if (tipo == null) return;
                boolean extrano = "extrano".equals(tipo);
                boolean pense = "pense".equals(tipo);
                if (pense && !enqueuePense(c, replyId)) {
                    Notif.show(c, RESPONSE_FAILED_ID, "Nuestro lugar",
                            "No se pudo guardar tu respuesta. Inténtalo otra vez.");
                    return;
                }
                JSONObject config = AvisosAle.read(c);
                if (AvisosAle.blocked(config, tipo)) {
                    AvisosAle.showBlocked(c);
                    if (pense && onSuccess != null) onSuccess.run();
                    return;
                }
                boolean sent;
                try {
                    sent = post(c, sp, act, tipo, config);
                } catch (Exception ignored) {
                    sent = false;
                }
                if (sent) {
                    if (extrano) {
                        synchronized (Action.class) {
                            sp.edit().putInt("pendExtrano", sp.getInt("pendExtrano", 0) + 1).apply();
                        }
                    }
                    if (onSuccess != null) onSuccess.run();
                } else {
                    Notif.show(c, RESPONSE_FAILED_ID, "Nuestro lugar",
                            "No se pudo mandar tu respuesta. Inténtalo otra vez.");
                }
            } finally {
                if (done != null) done.run();
            }
        }).start();
    }

    private static String tipoAviso(String act) {
        if ("extrano".equals(act) || "tambien".equals(act)) return "extrano";
        if ("love".equals(act) || "tequiero".equals(act)) return "like";
        if ("pense".equals(act)) return "pense";
        return null;
    }

    private static boolean validReplyId(String id) {
        return id != null && id.matches("android:[0-9a-f-]{36}");
    }

    private static synchronized boolean enqueuePense(Context c, String id) {
        if (!validReplyId(id)) return false;
        try {
            SharedPreferences sp = Loc.sp(c);
            JSONObject queue = new JSONObject(sp.getString(PENSE_QUEUE, "{}"));
            if (queue.has(id)) return true;
            byte[] key = Loc.key(c);
            if (key == null) return false;
            JSONObject tap = new JSONObject().put("a", System.currentTimeMillis());
            queue.put(id, Loc.enc(key, tap.toString()));
            return sp.edit().putString(PENSE_QUEUE, queue.toString()).commit();
        } catch (Exception ignored) {
            return false;
        }
    }

    static synchronized String penseReplies(Context c) {
        return Loc.sp(c).getString(PENSE_QUEUE, "{}");
    }

    static synchronized boolean ackPenseReply(Context c, String id) {
        if (!validReplyId(id)) return false;
        try {
            SharedPreferences sp = Loc.sp(c);
            JSONObject queue = new JSONObject(sp.getString(PENSE_QUEUE, "{}"));
            return queue.remove(id) != null && sp.edit().putString(PENSE_QUEUE, queue.toString()).commit();
        } catch (Exception ignored) {
            return false;
        }
    }

    private static boolean post(Context c, SharedPreferences sp, String act,
                                String tipo, JSONObject config) throws Exception {
        String topic = sp.getString("other", "").trim();
        if (topic.isEmpty()) return false;
        boolean extrano = "extrano".equals(tipo), pense = "pense".equals(tipo);
        String ir = extrano || pense ? tipo : "";
        byte[] key = Loc.key(c);
        if (key == null) return false;
        String me = sp.getString("myName", MainActivity.IS_JON ? "Jon" : "Ale");
        String t, m;
        if (extrano) {
            t = m = "🥺 " + me + ("tambien".equals(act) ? " también te extraña" : " te extraña");
        } else if (pense) {
            t = m = "💭 " + me + " también está pensando en ti";
        } else if ("tequiero".equals(act)) {
            t = m = "❤️ " + me + " te quiere";
        } else {
            t = "❤️ A " + me + " le encantó";
            m = t + " lo que le mandaste";
        }
        JSONObject payload = new JSONObject().put("t", t).put("m", m).put("ir", ir);
        String message = "nl1:" + Loc.enc(key, payload.toString());
        JSONObject body = new JSONObject().put("topic", topic).put("title", "Nuestro lugar")
                .put("message", message).put("priority", 4);
        if (extrano) body.put("click", "https://ale-meses.vercel.app/?ir=extrano");

        HttpURLConnection h = (HttpURLConnection) new URL("https://ntfy.sh/").openConnection();
        try {
            h.setConnectTimeout(pense ? 4000 : 15000);
            h.setReadTimeout(pense ? 4000 : 15000);
            h.setInstanceFollowRedirects(false);
            h.setDoOutput(true);
            h.setRequestMethod("POST");
            h.setRequestProperty("Content-Type", "application/json");
            long delay = AvisosAle.delay(config);
            if (delay > 0) body.put("delay", Long.toString(delay));
            try (OutputStream os = h.getOutputStream()) {
                os.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }
            int status = h.getResponseCode();
            return status >= 200 && status < 300;
        } finally {
            h.disconnect();
        }
    }
}
