package com.jon.nuestrolugar;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Calendar;

final class AvisosAle {
    static final String PREF = "ella-locks";

    private AvisosAle() {}

    static JSONObject read(Context c) {
        if (MainActivity.IS_JON) {
            String saved = Loc.sp(c).getString(PREF, null);
            if (saved != null) {
                try { return new JSONObject(saved); } catch (JSONException ignored) {}
            }
        }
        return new JSONObject();
    }

    static boolean blocked(JSONObject config, String type) {
        JSONObject allowed = config.optJSONObject("allowed");
        return config.optLong("muteUntil") > System.currentTimeMillis()
                || (allowed != null && !allowed.optBoolean(type, true));
    }

    static void showBlocked(Context c) {
        new Handler(Looper.getMainLooper()).post(() ->
                Toast.makeText(c, "Aviso bloqueado", Toast.LENGTH_SHORT).show());
    }

    private static int minutes(String time) {
        if (!time.matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]")) return -1;
        return Integer.parseInt(time.substring(0, 2)) * 60 + Integer.parseInt(time.substring(3));
    }

    static long delay(JSONObject config) {
        JSONObject quiet = config.optJSONObject("quiet");
        if (quiet == null) return 0;
        int start = minutes(quiet.optString("de")), end = minutes(quiet.optString("a"));
        if (start < 0 || end < 0 || start == end) return 0;
        Calendar local = Calendar.getInstance();
        long now = local.getTimeInMillis();
        int current = local.get(Calendar.HOUR_OF_DAY) * 60 + local.get(Calendar.MINUTE);
        boolean overnight = start > end;
        boolean inside = overnight ? current >= start || current < end : current >= start && current < end;
        if (!inside) return 0;
        if (overnight && current >= start) local.add(Calendar.DATE, 1);
        local.set(Calendar.HOUR_OF_DAY, end / 60);
        local.set(Calendar.MINUTE, end % 60);
        local.set(Calendar.SECOND, 0);
        local.set(Calendar.MILLISECOND, 0);
        return (Math.max(local.getTimeInMillis(), now + 30000) + 999) / 1000;
    }
}
