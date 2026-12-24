package com.jon.nuestrolugar;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONException;
import org.json.JSONObject;

/** Sesión personal de este celular. Va cifrada con Keystore; si Keystore falla no se guarda (nunca en texto plano). */
class Priv {
    static final String FALTA = "ses-falta";
    private static final String DATO = "priv";

    static boolean falta(Context c) { return Loc.sp(c).getBoolean(FALTA, false); }

    private static JSONObject sesion(Context c) {
        String enc = Loc.sp(c).getString(DATO, "");
        if (enc.isEmpty()) return new JSONObject();
        try { return new JSONObject(SecureKey.decrypt(enc)); } catch (Exception e) { return new JSONObject(); }
    }

    static synchronized String leer(Context c) {
        try { return sesion(c).put("falta", falta(c)).toString(); } catch (JSONException e) { return "{}"; }
    }

    static synchronized boolean guardar(Context c, String json) {
        if (json == null || json.length() > 2048) return false;
        try {
            JSONObject o = new JSONObject(json);
            if (o.optString("sid").isEmpty() || o.optString("m").isEmpty()) return false;
            String enc = SecureKey.encrypt(o.toString());
            if (!o.toString().equals(SecureKey.decrypt(enc))) return false;
            return Loc.sp(c).edit().putString(DATO, enc).putBoolean(FALTA, false).commit();
        } catch (Exception e) { return false; }
    }

    static synchronized void cerrar(Context c) {
        SharedPreferences.Editor e = Loc.sp(c).edit().remove(DATO).putBoolean(FALTA, true);
        Reminder.borrar(c, e);
        e.commit();
    }

    /** true si había una sesión y la reemplazó otra más nueva. */
    static synchronized boolean cerrarSiHayOtra(Context c, String sid, long t) {
        JSONObject o = sesion(c);
        String mia = o.optString("sid", "");
        if (sid.isEmpty() || mia.isEmpty() || mia.equals(sid) || t <= o.optLong("t", 0)) return false;
        cerrar(c);
        return true;
    }
}
