package com.jon.nuestrolugar;

import android.app.Activity;
import android.app.RemoteInput;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;

import org.json.JSONObject;

import java.util.UUID;

/** Entrada privada de RemoteInput. El PendingIntent abre una Activity directamente. */
public class ChatReplyActivity extends Activity {
    static final String TEXT = "chat-reply-text";
    private static final String QUEUE = "chat-replies";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent incoming = getIntent();
        Bundle results = RemoteInput.getResultsFromIntent(incoming);
        CharSequence raw = results == null ? null : results.getCharSequence(TEXT);
        String reply = raw == null ? "" : raw.toString().trim();
        boolean blocked = AvisosAle.blocked(AvisosAle.read(this), "chat");
        String replyId = reply.isEmpty() || reply.length() > 1000 ? null : enqueue(this, reply, blocked);
        if (replyId == null) {
            android.widget.Toast.makeText(this, R.string.chat_reply_failed, android.widget.Toast.LENGTH_SHORT).show();
            finish();
            return;
        }
        if (blocked) AvisosAle.showBlocked(this);
        Notif.chatSending(this, incoming.getIntExtra("nid", 0), replyId);
        startActivity(new Intent(this, MainActivity.class).putExtra("ir", "chat")
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP));
        finish();
    }

    private static synchronized String enqueue(Context c, String text, boolean blocked) {
        try {
            SharedPreferences sp = Loc.sp(c);
            byte[] key = Loc.key(c);
            if (key == null) return null;
            String id = "android:" + UUID.randomUUID();
            JSONObject reply = new JSONObject().put("t", text).put("a", System.currentTimeMillis());
            if (blocked) reply.put("noNotice", true);
            JSONObject queue = new JSONObject(sp.getString(QUEUE, "{}"));
            queue.put(id, Loc.enc(key, reply.toString()));
            return sp.edit().putString(QUEUE, queue.toString()).commit() ? id : null;
        } catch (Exception ignored) {
            return null;
        }
    }

    static synchronized String replies(Context c) {
        return Loc.sp(c).getString(QUEUE, "{}");
    }

    static synchronized boolean acknowledge(Context c, String id) {
        if (id == null || !id.matches("android:[0-9a-f-]{36}")) return false;
        try {
            SharedPreferences sp = Loc.sp(c);
            JSONObject queue = new JSONObject(sp.getString(QUEUE, "{}"));
            return queue.remove(id) != null && sp.edit().putString(QUEUE, queue.toString()).commit();
        } catch (Exception ignored) {
            return false;
        }
    }
}
