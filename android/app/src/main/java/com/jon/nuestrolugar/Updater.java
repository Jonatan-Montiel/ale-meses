package com.jon.nuestrolugar;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.Log;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.ConnectException;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.net.URL;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Actualizaciones de la app.
 *
 * - Revisa la versión al abrir la app (máx. cada 10 min) y en segundo plano desde PollJob (máx. cada 6 h).
 * - Si Android lo permite (API 31+, permiso «Instalar apps desconocidas» concedido a esta app, targetSdk suficiente) descarga el APK,
 *   lo verifica (SHA-256 si el CI lo publica, paquete, versión y firma) y lo instala SIN preguntar con PackageInstaller
 *   (USER_ACTION_NOT_REQUIRED), cuando la app NO está a la vista (al salir de ella o desde el job).
 * - Si Android requiere intervención, la puerta de la página indica qué hacer.
 * Pregunta primero a Vercel (llega aunque la compañía de celular no llegue a GitHub), luego a GitHub Pages y al final a la API de GitHub.
 */
class Updater {
    static final String T = "NLUpd";
    static final String[] SRC = {MainActivity.MIRROR + "dl/version.json", MainActivity.BASE + "dl/version.json"};
    static final String API = "https://api.github.com/repos/Jonatan-Montiel/nuestro-lugar/releases/tags/apk";
    static final String ACT = "com.jon.nuestrolugar.UPD_RESULT";
    static final String CH = "actualizacion";
    static final long BG_EVERY = 6 * 60 * 60 * 1000L;
    static final long MAX_APK = 80L * 1024 * 1024;
    static final String RELEASE = "https://github.com/Jonatan-Montiel/nuestro-lugar/releases/download/apk/";
    static final AtomicBoolean busy = new AtomicBoolean(false);
    private static final AtomicInteger awaiting = new AtomicInteger(-1);
    private static final long PHASE_TIMEOUT = 2 * 60 * 1000L;
    private static final long RESULT_TIMEOUT = 24 * 60 * 60 * 1000L;
    private static final int NO_DOWNLOAD = -2, UNKNOWN_PCT = -1;
    private static volatile int downloadPct = NO_DOWNLOAD;
    static volatile String lastInstallErr = "";

    static class Remote { long vc = -1; String url, sha, src, vn, stagedSha; }

    static String versionLabel(long vc, String vn) {
        return vn == null || vn.isEmpty() ? "v" + vc : vn;
    }

    interface Step { void on(String s); }

    static void step(Step st, String s) { if (st != null) { try { st.on(s); } catch (Throwable ignored) { } } }

    /** Fuentes del APK en orden: la que dio version.json primero, luego las demás. */
    static List<String> candidates(Remote r) {
        List<String> l = new ArrayList<>();
        String a = apkName();
        if (r.url != null) l.add(r.url);
        for (String u : new String[]{MainActivity.MIRROR + "dl/" + a, MainActivity.BASE + "dl/" + a, RELEASE + a}) if (!l.contains(u)) l.add(u);
        return l;
    }

    // ---------------------------------------------------------------- último resultado (para depurar desde la página)

    static void rec(Context c, String step, String err) {
        try { Loc.sp(c).edit().putString("upd-last-step", step).putString("upd-last-err", err == null ? "" : err).putLong("upd-last-t", System.currentTimeMillis()).apply(); }
        catch (Throwable ignored) { }
        Log.i(T, "estado: " + step + (err == null || err.isEmpty() ? "" : " · " + err));
    }

    static boolean canInstall(Context c) {
        return Build.VERSION.SDK_INT < 26 || c.getPackageManager().canRequestPackageInstalls();
    }

    static void phase(Context c, String fase, String msg) {
        Loc.sp(c).edit().putString("upd-fase", fase).putString("upd-msg", msg)
                .putLong("upd-fase-t", System.currentTimeMillis()).putLong("upd-fase-base", Beat.vc(c)).apply();
    }

    static String currentPhase(SharedPreferences sp, long local) {
        if (sp.getLong("upd-fase-base", 0) != local) return "";
        String fase = sp.getString("upd-fase", "");
        if (fase.equals("descargando") && downloadPct != NO_DOWNLOAD) return fase;
        long age = System.currentTimeMillis() - sp.getLong("upd-fase-t", 0);
        long limit = fase.equals("error") || fase.equals("bloqueador") ? RESULT_TIMEOUT : PHASE_TIMEOUT;
        return age >= 0 && age < limit ? fase : "";
    }

    /** Último resultado y estado de la puerta de actualización. */
    static String info(Context c) {
        try {
            SharedPreferences sp = Loc.sp(c);
            JSONObject o = new JSONObject();
            o.put("step", sp.getString("upd-last-step", "")); o.put("err", sp.getString("upd-last-err", "")); o.put("t", sp.getLong("upd-last-t", 0));
            long local = Beat.vc(c);
            boolean perm = canInstall(c);
            String fase = currentPhase(sp, local);
            if (perm && fase.equals("permiso")) fase = "";
            int pct = downloadPct;
            if (fase.isEmpty() && pct != NO_DOWNLOAD) fase = "descargando";
            o.put("vc", local);
            o.put("perm", perm);
            o.put("silent", canSilent(c));
            o.put("fase", fase);
            if (fase.equals("descargando") && pct >= 0) o.put("pct", pct);
            o.put("msg", fase.equals("error") ? sp.getString("upd-msg", "") : "");
            o.put("samsung", isSamsung() && Build.VERSION.SDK_INT >= 33);
            o.put("busy", busy.get() || awaiting.get() >= 0);
            o.put("disponible", sp.getLong("upd-disponible", 0));
            return o.toString();
        } catch (Exception e) { return ""; }
    }

    static synchronized void available(Context c, long vc) {
        if (vc <= 0 || vc >= 1000000) return;
        SharedPreferences sp = Loc.sp(c);
        long known = sp.getLong("upd-disponible", 0);
        if (vc > known) sp.edit().putLong("upd-disponible", vc).apply();
        MainActivity.updateAvailable(Math.max(known, vc));
    }

    static String why(Throwable e) {
        if (e instanceof UnknownHostException || e instanceof SocketTimeoutException || e instanceof ConnectException) return "No hubo conexión con el servidor de descargas.";
        String m = e.getMessage();
        if (m == null || m.isEmpty()) m = e.getClass().getSimpleName();
        return m.length() > 160 ? m.substring(0, 160) : m;
    }

    static String apkName() { return MainActivity.IS_JON ? "nuestro-lugar-jon.apk" : "nuestro-lugar.apk"; }

    // ---------------------------------------------------------------- red

    static HttpURLConnection open(String u, boolean bust, String accept) throws Exception {
        String full = bust ? u + (u.contains("?") ? "&" : "?") + "t=" + System.currentTimeMillis() : u;
        HttpURLConnection h = (HttpURLConnection) new URL(full).openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(30000); h.setUseCaches(false);
        if (accept != null) h.setRequestProperty("Accept", accept);
        h.setRequestProperty("User-Agent", "NuestroLugar");
        return h;
    }

    static String get(String u) throws Exception { return get(u, true); }

    static String get(String u, boolean bust) throws Exception {
        HttpURLConnection h = open(u, bust, "application/json");
        try {
            if (h.getResponseCode() != 200) throw new Exception("HTTP " + h.getResponseCode());
            StringBuilder sb = new StringBuilder();
            try (BufferedReader r = new BufferedReader(new InputStreamReader(h.getInputStream(), "UTF-8"))) { String l; while ((l = r.readLine()) != null) sb.append(l); }
            return sb.toString();
        } finally { h.disconnect(); }
    }

    static boolean online(Context c) {
        try {
            ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            Network n = cm.getActiveNetwork();
            if (n == null) return false;
            NetworkCapabilities nc = cm.getNetworkCapabilities(n);
            return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        } catch (Exception e) { return true; }
    }

    static boolean metered(Context c) {
        try { ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE); return cm != null && cm.isActiveNetworkMetered(); }
        catch (Exception e) { return false; }
    }

    /** Batería razonable para bajar e instalar en segundo plano: cargando, o al menos 20 % y sin ahorro de batería. */
    static boolean batteryOk(Context c) {
        try {
            Intent b = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (b == null) return true;
            int st = b.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
            if (st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL) return true;
            int lvl = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), sc = b.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
            if (lvl >= 0 && sc > 0 && lvl * 100 / sc < 20) return false;
            PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
            return pm == null || !pm.isPowerSaveMode();
        } catch (Exception e) { return true; }
    }

    /** En el emulador de la prueba del CI solo se revisa y se registra: nunca se descarga ni se instala. */
    static boolean isEmulator() {
        String f = Build.FINGERPRINT == null ? "" : Build.FINGERPRINT, hw = Build.HARDWARE == null ? "" : Build.HARDWARE, p = Build.PRODUCT == null ? "" : Build.PRODUCT;
        return f.startsWith("generic") || f.contains("emulator") || hw.contains("ranchu") || hw.contains("goldfish") || p.contains("sdk_gphone");
    }

    // ---------------------------------------------------------------- versión remota

    static Remote fetchRemote() {
        String apk = apkName();
        Remote r = new Remote();
        for (String s : SRC) {
            try {
                JSONObject o = new JSONObject(get(s));
                r.vc = o.getLong("vc"); r.url = s.replace("version.json", apk); r.src = s; r.vn = o.optString("vn", "");
                JSONObject h = o.optJSONObject("sha"); // campo aditivo del CI: {"nuestro-lugar.apk":"<sha256>", ...}
                if (h != null) { String x = h.optString(apk, ""); if (x.matches("[0-9a-fA-F]{64}")) r.sha = x.toLowerCase(Locale.ROOT); }
                break;
            } catch (Exception e) { Log.i(T, "no respondió " + s + ": " + e); r.vc = -1; }
        }
        boolean viaApi = false;
        if (r.vc < 0) {
            try {
                JSONObject o = new JSONObject(get(API, false));
                String body = o.optString("body", "");
                Matcher m = Pattern.compile("vc=(\\d+)").matcher(body);
                if (m.find()) r.vc = Long.parseLong(m.group(1));
                Matcher name = Pattern.compile("App (1\\.0\\.0\\.[0-9]+) ").matcher(body);
                if (name.find()) r.vn = name.group(1);
                JSONArray as = o.optJSONArray("assets");
                for (int i = 0; as != null && i < as.length(); i++) if (apk.equals(as.getJSONObject(i).optString("name"))) r.url = as.getJSONObject(i).optString("browser_download_url");
                r.src = API; viaApi = true;
            } catch (Exception e) { Log.i(T, "no respondió la API: " + e); }
        }
        if (r.vc < 0) return null;
        if (r.sha == null && r.url != null) { // si el JSON no trae el hash, prueba el archivo .sha256 junto al APK
            try {
                String t = get(r.url + ".sha256", !viaApi).trim();
                String x = t.split("\\s+")[0];
                if (x.matches("[0-9a-fA-F]{64}")) r.sha = x.toLowerCase(Locale.ROOT);
            } catch (Exception e) { Log.i(T, "sin sha256 publicado: " + e); }
        }
        return r;
    }

    // ---------------------------------------------------------------- permisos / requisitos

    /** ¿Puede esta app instalarse una actualización a sí misma sin preguntar? */
    static boolean canSilent(Context c) {
        if (Build.VERSION.SDK_INT < 31) return false;
        try {
            if (!canInstall(c)) return false;
            // targetSdk mínimo que exige Android para USER_ACTION_NOT_REQUIRED (docs de SessionParams.setRequireUserAction)
            int sdk = Build.VERSION.SDK_INT;
            int need = sdk >= 37 ? 35 : sdk >= 36 ? 34 : sdk >= 35 ? 33 : sdk >= 34 ? 31 : sdk >= 33 ? 30 : 29;
            return c.getApplicationInfo().targetSdkVersion >= need;
        } catch (Exception e) { return false; }
    }

    static void openUnknownSources(Activity a) {
        try {
            if (Build.VERSION.SDK_INT >= 26) a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())));
        } catch (Exception ignored) { }
    }

    // ---------------------------------------------------------------- descarga y verificación

    static File dir(Context c) { File d = new File(c.getCacheDir(), "upd"); d.mkdirs(); return d; }

    static File staged(Context c, long vc) { return new File(dir(c), "nl-" + vc + ".apk"); }

    static void cleanup(Context c) {
        try { File[] fs = dir(c).listFiles(); if (fs != null) for (File f : fs) f.delete(); } catch (Exception ignored) { }
        try { Loc.sp(c).edit().remove("upd-staged").remove("upd-staged-vn").remove("upd-sha").apply(); } catch (Exception ignored) { }
    }

    static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }

    static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) { byte[] b = new byte[16384]; int n; while ((n = in.read(b)) != -1) md.update(b, 0, n); }
        return hex(md.digest());
    }

    static Set<String> certs(Signature[] ss) {
        Set<String> out = new HashSet<>();
        try { if (ss != null) for (Signature s : ss) out.add(hex(MessageDigest.getInstance("SHA-256").digest(s.toByteArray()))); } catch (Exception ignored) { }
        return out;
    }

    /** 1 = misma firma, 0 = distinta, -1 = el sistema no dio la firma del archivo. */
    static int sameSigner(PackageInfo apk, PackageInfo cur) {
        Set<String> a, b;
        if (Build.VERSION.SDK_INT >= 28) {
            SigningInfo sa = apk.signingInfo, sb = cur.signingInfo;
            if (sa == null || sb == null) return -1;
            a = certs(sa.getApkContentsSigners());
            b = certs(sb.getApkContentsSigners());
            if (!sb.hasMultipleSigners()) b.addAll(certs(sb.getSigningCertificateHistory()));
        } else {
            a = certs(apk.signatures); b = certs(cur.signatures);
        }
        if (a.isEmpty()) return -1;
        return b.containsAll(a) ? 1 : 0;
    }

    /** null si el APK es válido; si no, el motivo. */
    static String verify(Context c, File f, Remote r) {
        try {
            if (!f.isFile() || f.length() < 10000) return "archivo vacío o muy chico";
            if (r.sha != null && !r.sha.equalsIgnoreCase(sha256(f))) return "el SHA-256 no coincide";
            PackageManager pm = c.getPackageManager();
            int fl = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
            PackageInfo ai = pm.getPackageArchiveInfo(f.getAbsolutePath(), fl);
            if (ai == null) return "no se pudo leer el APK";
            if (!c.getPackageName().equals(ai.packageName)) return "es de otro paquete: " + ai.packageName;
            long av = Build.VERSION.SDK_INT >= 28 ? ai.getLongVersionCode() : ai.versionCode;
            if (av <= Beat.vc(c)) return "no es más nueva que la instalada";
            if (r.vc > 0 && av != r.vc) return "su versión (" + av + ") no es la anunciada (" + r.vc + ")";
            int sg = sameSigner(ai, pm.getPackageInfo(c.getPackageName(), fl));
            if (sg == 0) return "la firma no coincide con la instalada";
            if (sg < 0 && r.sha == null) return "no se pudo comprobar la firma ni hay SHA-256";
            return null;
        } catch (Exception e) { return "error al verificar: " + e; }
    }

    /** Descarga (si hace falta) y verifica el APK. Devuelve el archivo listo o lanza excepción. */
    static File stage(Context c, Remote r, boolean background, String url, Step st) throws Exception {
        File d = dir(c), f = staged(c, r.vc);
        if (f.exists()) { step(st, "Verificando…"); if (verify(c, f, r) == null) return f; f.delete(); }
        File[] old = d.listFiles(); if (old != null) for (File o : old) o.delete();
        File part = new File(d, "nl-" + r.vc + ".part");
        boolean api = url.startsWith("https://github.com/") || url.contains("githubusercontent.com");
        step(st, "Descargando…");
        HttpURLConnection h = open(url, !api, null);
        try {
            downloadPct = UNKNOWN_PCT;
            h.setUseCaches(false); h.setRequestProperty("Cache-Control", "no-cache");
            if (h.getResponseCode() != 200) throw new Exception("HTTP " + h.getResponseCode());
            long len = h.getContentLength();
            if (background && len > 15L * 1024 * 1024 && metered(c)) throw new Exception("APK grande con datos móviles: se espera a Wi-Fi");
            if (len > 0) downloadPct = 0;
            try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                byte[] b = new byte[16384]; long t = 0; int n;
                while ((n = in.read(b)) != -1) {
                    t += n; if (t > MAX_APK) throw new IOException("APK demasiado grande"); out.write(b, 0, n);
                    if (len > 0) {
                        int pct = (int) Math.min(100, t * 100 / len);
                        if (pct != downloadPct) downloadPct = pct;
                    }
                }
            }
        } finally {
            downloadPct = NO_DOWNLOAD;
            h.disconnect();
        }
        if (!part.renameTo(f)) { part.delete(); throw new IOException("no se pudo guardar el APK"); }
        step(st, "Verificando…");
        String bad = verify(c, f, r);
        if (bad != null) { f.delete(); throw new Exception("verificación fallida: " + bad); }
        Log.i(T, "APK v" + r.vc + " descargado y verificado (" + f.length() + " bytes, sha256 " + (r.sha != null ? "ok" : "no publicado") + ")");
        return f;
    }

    /** Sha-256 publicado junto a esa fuente (null si no hay). */
    static String shaOf(String url) {
        try {
            String x = get(url + ".sha256", !url.startsWith("https://github.com/")).trim().split("\\s+")[0];
            return x.matches("[0-9a-fA-F]{64}") ? x.toLowerCase(Locale.ROOT) : null;
        } catch (Exception e) { return null; }
    }

    /** Como stage, pero si una fuente falla (caché vieja, versión o SHA que no coinciden, HTTP) prueba las demás antes de rendirse. */
    static File stageAny(Context c, Remote r, boolean background, Step st) throws Exception {
        Exception last = null; boolean first = true;
        for (String u : candidates(r)) {
            try {
                Remote q = r;
                if (!first) { q = new Remote(); q.vc = r.vc; q.url = u; q.src = u; q.sha = shaOf(u); } // cada fuente se verifica con su propio hash
                File f = stage(c, q, background, u, st);
                r.stagedSha = q.sha;
                return f;
            } catch (Exception e) {
                last = e; first = false;
                Log.i(T, "falló la fuente " + u + ": " + e);
                String m = String.valueOf(e.getMessage());
                if (m.contains("Wi-Fi") || m.contains("demasiado grande")) throw e;
            }
        }
        throw last != null ? last : new Exception("no hay fuente de descarga");
    }

    static void rememberStaged(Context c, Remote r, String sha) {
        Loc.sp(c).edit().putLong("upd-staged", r.vc)
                .putString("upd-staged-vn", r.vn == null ? "" : r.vn)
                .putString("upd-sha", sha == null ? "" : sha).apply();
    }

    // ---------------------------------------------------------------- instalación

    /** Crea la sesión de PackageInstaller y la manda. El resultado llega a UpdRx. */
    static boolean installApk(Context c, File f, boolean silent) {
        try {
            PackageInstaller pi = c.getPackageManager().getPackageInstaller();
            Loc.sp(c).edit().remove("upd-sid").apply();
            for (PackageInstaller.SessionInfo si : pi.getMySessions()) { try { pi.abandonSession(si.getSessionId()); } catch (Exception ignored) { } }
            PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            p.setAppPackageName(c.getPackageName());
            p.setSize(f.length());
            if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(silent ? PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED : PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
            int id = pi.createSession(p);
            Loc.sp(c).edit().putInt("upd-sid", id).remove("upd-pua").apply(); // sesión vigente; «upd-pua» = en esa sesión el sistema sí pidió confirmar al usuario
            PackageInstaller.Session s = pi.openSession(id);
            try {
                try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("nl.apk", 0, f.length())) {
                    byte[] b = new byte[16384]; int n;
                    while ((n = in.read(b)) != -1) out.write(b, 0, n);
                    s.fsync(out);
                }
                Intent it = new Intent(c, UpdRx.class).setAction(ACT).putExtra("silent", silent).putExtra("sid", id);
                // el sistema agrega datos al intent, por eso debe ser mutable (y explícito)
                PendingIntent pend = PendingIntent.getBroadcast(c, id, it, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
                Log.i(T, "commit de la sesión " + id + (silent ? " (sin preguntar)" : " (con confirmación)"));
                if (!silent) awaiting.set(id);
                s.commit(pend.getIntentSender());
                if (!silent) new Handler(Looper.getMainLooper()).postDelayed(() -> {
                    if (!resolved(id)) return;
                    if (isSamsung()) onSamsungBlock(c, false, "el instalador no respondió en 25 s");
                    else failFront(c, "El instalador no respondió. Intenta de nuevo.");
                }, 25000);
            } catch (Exception e) {
                resolved(id);
                Loc.sp(c).edit().remove("upd-sid").apply();
                try { s.abandon(); } catch (Exception ignored) { }
                throw e;
            } finally {
                try { s.close(); } catch (Exception ignored) { }
            }
            return true;
        } catch (Exception e) {
            Log.i(T, "no se pudo instalar con PackageInstaller: " + e);
            lastInstallErr = why(e);
            return false;
        }
    }

    static void commitSilent(Context c, File f, long vc, String vn) {
        SharedPreferences sp = Loc.sp(c);
        sp.edit().putInt("upd-n", sp.getInt("upd-n", 0) + 1).apply(); // intentos; con 2 se pasa al aviso con un toque
        Log.i(T, "instalando v" + vc + " sin preguntar");
        rec(c, "instalando sin preguntar (" + versionLabel(vc, vn) + ")", null);
        if (!installApk(c, f, true)) rec(c, "falló la instalación automática", lastInstallErr);
    }

    /** Al salir de la app (pantalla apagada, inicio…): si ya hay una versión lista y verificada, se instala sin molestar. */
    static void onLeave(final Context c) {
        if (awaiting.get() >= 0 || isEmulator() || !canSilent(c)) return;
        final SharedPreferences sp = Loc.sp(c);
        final long sv = sp.getLong("upd-staged", 0);
        if (sv <= Beat.vc(c) || sp.getLong("upd-cv", 0) != sv || sp.getInt("upd-n", 0) >= 2) return;
        if (!busy.compareAndSet(false, true)) return;
        new Thread(() -> {
            try {
                File f = staged(c, sv);
                Remote r = new Remote(); r.vc = sv; String x = sp.getString("upd-sha", ""); r.sha = x.isEmpty() ? null : x;
                if (Notif.appVisible || !batteryOk(c)) return;
                if (verify(c, f, r) == null) commitSilent(c, f, sv, sp.getString("upd-staged-vn", ""));
            } catch (Throwable t) { Log.i(T, "onLeave: " + t); }
            finally { busy.set(false); }
        }).start();
    }

    // ---------------------------------------------------------------- revisión

    /** Al tocar el aviso «hay una versión nueva»: revisa sin esperar. */
    static void force(Activity a) { Loc.sp(a).edit().putLong("upd-check", 0).apply(); check(a); }

    /** Al abrir la app (máximo cada 10 min). */
    static void check(final Activity a) {
        final SharedPreferences sp = a.getSharedPreferences("nl", Activity.MODE_PRIVATE);
        if (System.currentTimeMillis() - sp.getLong("upd-check", 0) < 10 * 60 * 1000L) return; // máximo cada 10 min
        if (!busy.compareAndSet(false, true)) return;
        sp.edit().putLong("upd-check", System.currentTimeMillis()).apply();
        new Thread(() -> {
            try {
                if (!process(a, true)) sp.edit().putLong("upd-check", 0).apply(); // sin respuesta: vuelve a intentar la próxima vez que abra
            } catch (Throwable t) { Log.i(T, "check: " + t); sp.edit().putLong("upd-check", 0).apply(); }
            finally { busy.set(false); }
        }).start();
    }

    /** Desde la puerta: reutiliza la descarga verificada si aún sirve, incluso sin conexión. */
    static void checkManual(Activity a, int expectedVc) {
        if (isEmulator() || a.isFinishing() || a.isDestroyed()) return;
        final Context c = a.getApplicationContext();
        long local = Beat.vc(c);
        if (expectedVc <= local || expectedVc >= 1000000) return;
        MainActivity.updateAvailable(expectedVc);
        if (!canInstall(c)) {
            rec(c, "sin permiso de instalar", null);
            phase(c, "permiso", "");
            // una página vieja en caché no conoce la fase «permiso»: se abren los ajustes directo (no es un diálogo)
            a.runOnUiThread(() -> { if (!a.isFinishing() && !a.isDestroyed()) openUnknownSources(a); });
            return;
        }
        if (awaiting.get() >= 0 || !busy.compareAndSet(false, true)) return;
        phase(c, "descargando", "");
        new Thread(() -> {
            try {
                SharedPreferences sp = Loc.sp(c);
                File f = null;
                if (sp.getLong("upd-staged", 0) == expectedVc) {
                    Remote cached = new Remote();
                    cached.vc = expectedVc;
                    String sha = sp.getString("upd-sha", "");
                    cached.sha = sha.isEmpty() ? null : sha;
                    File candidate = staged(c, cached.vc);
                    phase(c, "verificando", "");
                    if (verify(c, candidate, cached) == null) {
                        f = candidate;
                        available(c, cached.vc);
                    } else phase(c, "descargando", "");
                }
                if (f == null) {
                    Remote r = fetchRemote();
                    if (r == null || r.url == null || r.vc < expectedVc) {
                        failFront(c, "No pude encontrar la actualización. Intenta de nuevo en un momento.");
                        return;
                    }
                    rememberVersion(sp, r.vc);
                    available(c, r.vc);
                    rec(c, "descargando (" + versionLabel(r.vc, r.vn) + ")", null);
                    f = stageAny(c, r, false, s -> phase(c, s.startsWith("Verificando") ? "verificando" : "descargando", ""));
                    rememberStaged(c, r, r.stagedSha);
                }
                rec(c, "verificada, abriendo el instalador", null);
                if (!installApk(c, f, false)) {
                    failFront(c, "El sistema no aceptó iniciar la instalación (" + lastInstallErr + ").");
                }
            } catch (Throwable e) {
                Log.i(T, "flujo con confirmación: " + e);
                failFront(c, "No se pudo bajar o verificar la actualización: " + why(e));
            } finally { busy.set(false); }
        }).start();
    }

    static void rememberVersion(SharedPreferences sp, long vc) {
        if (sp.getLong("upd-cv", 0) == vc) return;
        sp.edit().putLong("upd-cv", vc).putInt("upd-n", 0).putInt("upd-d", 0)
                .remove("upd-staged").remove("upd-staged-vn").remove("upd-sha").apply();
    }

    /** Desde PollJob (ya en un hilo aparte): máximo cada 6 h, o en cada vuelta si ya hay una versión descargada esperando para instalarse. */
    static void background(Context c) {
        SharedPreferences sp = Loc.sp(c);
        long now = System.currentTimeMillis();
        boolean waiting = sp.getLong("upd-staged", 0) > Beat.vc(c) && sp.getInt("upd-n", 0) < 2;
        if (!waiting && now - sp.getLong("upd-bg", 0) < BG_EVERY) return;
        if (Notif.appVisible || awaiting.get() >= 0) return;
        if (!busy.compareAndSet(false, true)) return;
        try {
            sp.edit().putLong("upd-bg", now).apply();
            if (!process(c, false)) sp.edit().putLong("upd-bg", now - BG_EVERY + 30 * 60 * 1000L).apply(); // sin red: reintenta en ~30 min
        } catch (Throwable t) { Log.i(T, "background: " + t); }
        finally { busy.set(false); }
    }

    /** Devuelve false si no hubo respuesta de ningún servidor (para reintentar pronto). */
    static boolean process(Context c, boolean fg) {
        SharedPreferences sp = Loc.sp(c);
        Remote r = fetchRemote();
        long local = Beat.vc(c);
        Log.i(T, "remota=" + (r == null ? -1 : r.vc) + " instalada=" + local + " fuente=" + (r == null ? null : r.src) + (fg ? " (al abrir)" : " (segundo plano)"));
        if (r == null) return false;
        if (r.vc <= local || r.url == null) { if (sp.getLong("upd-staged", 0) != 0) cleanup(c); return true; }
        if (isEmulator()) { Log.i(T, "emulador: no se descarga ni se instala"); return true; }
        rememberVersion(sp, r.vc);
        boolean silent = canSilent(c) && sp.getInt("upd-n", 0) < 2 && sp.getInt("upd-d", 0) < 3;
        Log.i(T, "instalación sin preguntar " + (silent ? "disponible" : "NO disponible (se avisará)"));
        if (silent) {
            if (awaiting.get() >= 0 || !online(c) || (!fg && !batteryOk(c))) return true;
            try {
                File f = stageAny(c, r, !fg, null);
                rec(c, "descargada y verificada (" + versionLabel(r.vc, r.vn) + ")", null);
                rememberStaged(c, r, r.sha);
                // con la app a la vista no se instala (cerraría la app en la cara de Ale): se instala al salir (onLeave) o desde el job
                if (!Notif.appVisible) commitSilent(c, f, r.vc, r.vn);
            } catch (Exception e) {
                Log.i(T, "descarga/verificación: " + e);
                rec(c, "falló la descarga automática", why(e));
                sp.edit().putInt("upd-d", sp.getInt("upd-d", 0) + 1).apply();
            }
            return true;
        }
        available(c, r.vc);
        if (!Notif.appVisible) notifyAvailable(c, r);
        return true;
    }

    // ---------------------------------------------------------------- avisos

    /** Libera solo la espera de la sesión que respondió. */
    static boolean resolved(int id) { return id >= 0 && awaiting.compareAndSet(id, -1); }

    static void failFront(Context c, String motivo) {
        rec(c, "no se pudo actualizar", motivo);
        phase(c, "error", motivo);
        if (Notif.appVisible) return;
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("upd", 1);
        note(c, 4101, "No se pudo actualizar 😕", motivo + " Toca para intentarlo de nuevo.",
                PendingIntent.getActivity(c, 4101, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    }

    // ---------------------------------------------------------------- Bloqueador automático de Samsung

    static boolean isSamsung() { return Build.MANUFACTURER != null && Build.MANUFACTURER.trim().equalsIgnoreCase("samsung"); }

    /**
     * ¿Esta respuesta del instalador es el Bloqueador automático de Samsung? Solo en Samsung y solo con señales claras:
     * BLOCKED; FAILURE con un mensaje que hable de bloqueo; ABORTED con ese tipo de mensaje o sin que el sistema haya pedido
     * confirmar en esa misma sesión (si el usuario tocó «Cancelar» sí hubo confirmación, y entonces NO se trata como bloqueador).
     * Si no se puede distinguir, devuelve false.
     */
    static boolean samsungBlock(Context c, Intent i, int st, String msg) {
        if (!isSamsung()) return false;
        String m = msg == null ? "" : msg.toLowerCase(Locale.ROOT);
        boolean kw = (m.contains("block") || m.contains("auto blocker") || m.contains("autoblocker") || m.contains("no permitido")) && !m.contains("abandon");
        if (st == PackageInstaller.STATUS_FAILURE_BLOCKED) return true;
        if (st == PackageInstaller.STATUS_FAILURE) return kw;
        if (st == PackageInstaller.STATUS_FAILURE_ABORTED) {
            if (kw) return true;
            SharedPreferences sp = Loc.sp(c);
            int sid = i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1);
            // solo la sesión vigente (las anteriores se abandonan al crear una nueva y eso también llega como ABORTED)
            return sid >= 0 && sid == sp.getInt("upd-sid", -2) && sp.getInt("upd-pua", -2) != sid && !m.contains("abandon");
        }
        return false;
    }

    /** Intenta abrir el Bloqueador y, si el equipo no lo permite, abre Ajustes. */
    static void openSecuritySettings(Activity a) {
        try {
            a.startActivity(new Intent(Intent.ACTION_MAIN)
                    .addCategory(Intent.CATEGORY_LAUNCHER)
                    .setPackage("com.samsung.android.rampart"));
            return;
        } catch (Exception ignored) { }
        try { a.startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS)); }
        catch (Throwable e) {
            try { a.startActivity(new Intent(Settings.ACTION_SETTINGS)); }
            catch (Throwable ignored) { }
        }
    }

    /** Recupera el estado al tocar la notificación del Bloqueador. */
    static void showBlockerIfAsked(Activity a, Intent i) {
        if (i == null || !i.hasExtra("blk")) return;
        i.removeExtra("blk");
        // la versión nunca sale del intent (MainActivity es exportada): solo la que guardó el propio actualizador
        long vc = Loc.sp(a).getLong("upd-cv", 0);
        if (vc <= Beat.vc(a)) return;
        phase(a, "bloqueador", "");
        available(a, vc);
    }

    static void onSamsungBlock(Context c, boolean silent, String detail) {
        SharedPreferences sp = Loc.sp(c);
        rec(c, "bloqueador Samsung", detail);
        phase(c, "bloqueador", "");
        long vc = sp.getLong("upd-cv", 0);
        available(c, vc);
        if (silent) {
            sp.edit().putInt("upd-n", 2).apply();
            if (vc != 0 && sp.getLong("upd-blk", 0) == vc) return;
            sp.edit().putLong("upd-blk", vc).apply();
        }
        if (Notif.appVisible) return;
        Intent it = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("blk", 1);
        note(c, 4104, "No se pudo actualizar", "Tu Samsung tiene activado el Bloqueador automático y no deja instalar la actualización. Toca para ver cómo quitarlo.",
                PendingIntent.getActivity(c, 4104, it, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    }

    static void channel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(new NotificationChannel(CH, "Actualizaciones de la app", NotificationManager.IMPORTANCE_LOW));
        }
    }

    static void note(Context c, int id, String title, String text, PendingIntent pi) {
        try {
            channel(c);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH) : new Notification.Builder(c);
            b.setSmallIcon(R.drawable.ic_stat).setColor(Color.parseColor("#e85d84")).setContentTitle(title).setContentText(text).setAutoCancel(true).setContentIntent(pi);
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm != null) nm.notify(id, b.build());
        } catch (Exception ignored) { }
    }

    /** Segundo plano y sin instalación silenciosa: una sola notificación por versión; al tocarla se abre la app. */
    static void notifyAvailable(Context c, Remote r) {
        long vc = r.vc;
        SharedPreferences sp = Loc.sp(c);
        if (sp.getLong("upd-notified", 0) == vc || sp.getLong("upd-blk", 0) == vc) return;
        sp.edit().putLong("upd-notified", vc).apply();
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("upd", 1);
        note(c, 4103, "Hay una versión nueva 💗", "Toca para actualizar Nuestro lugar (versión " + versionLabel(vc, r.vn) + ").",
                PendingIntent.getActivity(c, 4103, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    }

    /** El sistema pidió confirmar en segundo plano: la puerta permite volver a abrir el instalador. */
    static void notifyConfirm(Context c) {
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("upd", 1);
        note(c, 4102, "Hay una versión nueva 💗", "Toca para abrir Nuestro lugar y confirmar la instalación.",
                PendingIntent.getActivity(c, 4102, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    }

    // ---------------------------------------------------------------- al abrir

    /** «Se actualizó a la vN 💗». */
    static void afterOpen(final Activity a) {
        final SharedPreferences sp = Loc.sp(a);
        long v = Beat.vc(a), last = sp.getLong("last-vc", 0);
        sp.edit().putLong("last-vc", v).apply();
        boolean linked = sp.getBoolean("linked", false);
        if (last > 0 && v > last && linked) {
            try { Toast.makeText(a, "Se actualizó a la versión " + versionLabel(v, BuildConfig.VERSION_NAME) + " 💗", Toast.LENGTH_LONG).show(); } catch (Exception ignored) { }
            try { NotificationManager nm = a.getSystemService(NotificationManager.class); if (nm != null) { nm.cancel(4102); nm.cancel(4103); } } catch (Exception ignored) { }
        }
    }
}
