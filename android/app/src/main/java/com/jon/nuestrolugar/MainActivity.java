package com.jon.nuestrolugar;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.text.InputType;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceError;
import android.webkit.WebResourceResponse;
import android.webkit.SslErrorHandler;
import android.net.http.SslError;
import android.net.LinkProperties;
import android.net.Network;
import android.widget.FrameLayout;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.URL;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.content.ContentValues;
import android.content.pm.ShortcutManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import org.json.JSONArray;
import org.json.JSONObject;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.CancellationSignal;
import android.widget.ScrollView;
import android.view.inputmethod.EditorInfo;

public class MainActivity extends Activity {
    static final String BASE = "https://jonatan-montiel.github.io/nuestro-lugar/";
    static final boolean IS_JON = "yo".equals(BuildConfig.WHO);
    /** Jon abre la página con el editor; Ale la abre normal. */
    // Copia de la página en otro servidor por si la compañía de celular no llega a GitHub
    static final String MIRROR = "https://ale-meses.vercel.app/";
    /** La misma página con su nombre. MIRROR se queda porque ahí están los datos locales de quien ya la usó. */
    static final String NUEVA = "https://nuestrolugar.vercel.app/";
    long vc() { try { android.content.pm.PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0); return Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode; } catch (Exception e) { return 0; } }
    String base() { String h = sp == null ? BASE : sp.getString("host", BASE); return MIRROR.equals(h) ? MIRROR : BASE; }
    String other() { return BASE.equals(base()) ? MIRROR : BASE; }
    String home() { return home(base()); }
    String home(String b) { String k = sp == null ? "" : SecureKey.get(this); return (IS_JON ? b + "?editar" : b) + (k.isEmpty() ? "" : "#k=" + k); }
    static boolean ours(String u) {
        if (u == null || !(u.startsWith(BASE) || u.startsWith(MIRROR) || u.startsWith(NUEVA))) return false;
        try {
            Uri p = Uri.parse(u); String h = p.getHost();
            if (!"https".equals(p.getScheme()) || h == null || p.getUserInfo() != null) return false;
            if (h.equals("ale-meses.vercel.app") || h.equals("nuestrolugar.vercel.app")) return true;
            String path = p.getPath() == null ? "" : p.getPath();
            return h.equals("jonatan-montiel.github.io") && (path.equals("/nuestro-lugar") || path.startsWith("/nuestro-lugar/"));
        } catch (Exception e) { return false; }
    }
    /** URL actual de la WebView principal (la actualiza onPageStarted/onPageFinished); el puente solo responde si es nuestra. */
    volatile String bridgeUrl = null;
    boolean fromOurPage() { return ours(bridgeUrl); }
    String goTo = null; JSONArray share = null; boolean pageReady = false;
    long loadedAt = 0, pausedAt = 0;
    WebView wv;
    static volatile MainActivity cur;
    static void updateAvailable(long vc) {
        MainActivity a = cur;
        if (a == null || vc <= 0) return;
        a.runOnUiThread(() -> {
            if (cur != a || a.isFinishing() || a.isDestroyed() || a.wv == null || !a.fromOurPage()) return;
            a.wv.evaluateJavascript("window.__updDisponible&&window.__updDisponible(" + vc + ")", null);
        });
    }
    /** Agrega la cuenta en la app autenticadora; si no hay ninguna, abre la tienda en Google Authenticator. */
    void abrirAutenticador(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); }
        catch (android.content.ActivityNotFoundException e) {
            Toast.makeText(this, "Instala Google Authenticator, regresa y toca el botón otra vez", Toast.LENGTH_LONG).show();
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2")));
        }
    }
    static void sesionCerrada() {
        MainActivity a = cur;
        if (a == null) return;
        a.runOnUiThread(() -> {
            if (cur != a || a.isFinishing() || a.isDestroyed() || a.wv == null || !a.fromOurPage()) return;
            a.wv.evaluateJavascript("window.__sesionCerrada&&window.__sesionCerrada()", null);
        });
    }
    /** AsistenteActivity (el widget) usa esta misma pantalla como ventana flotante. */
    boolean flota() { return false; }
    void flotaFin(String mensaje) { }
    void flotaApp() { }
    ValueCallback<Uri[]> fileCb;
    PermissionRequest pendingPerm;
    SharedPreferences sp;
    boolean badLink = false;
    android.app.AlertDialog relinkDialog = null;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        // «Apps recientes» no muestra el contenido; las capturas siguen permitidas.
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false);
        borrarAbiertos();
        sp = getSharedPreferences("nl", MODE_PRIVATE);
        if (flota()) {
            applyEdge("#000000", false, false);
            if (sp.getBoolean("linked", false)) showWeb(null); else flotaApp();
            return;
        }
        Reminder.cancelLegacyAlarm(this);
        sp.edit().remove("chat-replies").remove("pense-replies").apply();
        limpiarDatosRetirados();
        limpiarPreferenciasActualizador();
        if (sp.getBoolean("edge", false)) applyEdge(sp.getString("barBot", ""), sp.getBoolean("barLT", false), sp.getBoolean("barLB", false));
        else applyBars(sp.getString("barTop", ""), sp.getString("barBot", ""), sp.getBoolean("barLT", false), sp.getBoolean("barLB", false));
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
        Notif.channel(this);
        PollJob.schedule(this);
        StreamService.start(this);
        sp.edit().putString("who", BuildConfig.WHO).apply();
        if (!sp.getBoolean("linked", false)) showLinkScreen();
        else showWeb(null);
        if (getIntent() != null && getIntent().hasExtra("upd")) Updater.force(this);
        else Updater.check(this);
        setupShortcuts();
        handleIntent(getIntent());
        Updater.showBlockerIfAsked(this, getIntent());
    }

    private void limpiarDatosRetirados() {
        String migracion = "limpieza-pantalla-inicio";
        if (sp.getBoolean(migracion, false)) return;

        File dir = getFilesDir();
        boolean archivosBorrados = true;
        for (String nombre : new String[]{"foto-dia.bin", "foto-dia.bin.tmp", "foto-dia.jpg", "foto-dia.jpg.tmp"}) {
            File archivo = new File(dir, nombre);
            if (!archivo.delete() && archivo.exists()) archivosBorrados = false;
        }

        SharedPreferences.Editor edit = sp.edit()
                .remove("widget")
                .remove("estado")
                .remove("cuenta")
                .remove("calendario")
                .remove("ex-day")
                .remove("ex-n")
                .remove("foto-dia-t")
                .remove("vernos-widget-date")
                .remove("vernos-widget-hidden");
        if (archivosBorrados) edit.putBoolean(migracion, true);
        edit.apply();
    }

    private void limpiarPreferenciasActualizador() {
        String migracion = "limpieza-dialogos-actualizador";
        if (sp.getBoolean(migracion, false)) return;
        sp.edit().remove("upd-blk-manual").remove("auto-ask-t").remove("auto-ask")
                .putBoolean(migracion, true).apply();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        handleIntent(i);
        if (i != null && i.hasExtra("upd")) Updater.force(this);
        Updater.showBlockerIfAsked(this, i);
        // si al volver se va a recargar la página, se entrega después de recargar (si no, se pierde)
        boolean reload = wv != null && pausedAt > 0 && System.currentTimeMillis() - pausedAt > 2 * 60 * 1000L;
        if (!reload) deliver();
    }

    void setupShortcuts() {
        if (Build.VERSION.SDK_INT < 25) return;
        try {
            ShortcutManager sm = getSystemService(ShortcutManager.class);
            if (sm == null) return;
            // Ya no hay accesos directos: se quitan los que dejó una versión anterior (también los fijados).
            sm.removeAllDynamicShortcuts();
            sm.disableShortcuts(java.util.Arrays.asList("buzon", "extrano", "voz", "cuentas", "bebes", "foto", "planes", "calendario", "promesas", "aprender", "pelis", "chat"));
        } catch (Exception ignored) { }
    }

    /** Atajos del ícono y fotos compartidas desde la galería. */
    void handleIntent(Intent i) {
        if (i == null) return;
        String ir = i.getStringExtra("ir");
        // Al volver desde «Recientes» Android repite el mismo Intent: no se abre otra vez.
        if (ir != null) { if ((i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) goTo = ir; i.removeExtra("ir"); }
        String a = i.getAction();
        if (Intent.ACTION_SEND.equals(a) || Intent.ACTION_SEND_MULTIPLE.equals(a)) {
            ArrayList<Uri> us = new ArrayList<>();
            if (Intent.ACTION_SEND.equals(a)) { Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); if (u != null) us.add(u); }
            else { ArrayList<Uri> m = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (m != null) us.addAll(m); }
            JSONArray arr = new JSONArray();
            for (int k = 0; k < us.size() && k < 10; k++) { String d = shrink(us.get(k)); if (d != null) arr.put(d); }
            if (arr.length() > 0) { share = arr; goTo = "momentos"; }
            i.setAction(Intent.ACTION_MAIN);
        }
    }

    String shrink(Uri u) {
        try {
            BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true;
            try (InputStream in = getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, o); }
            int s = 1; while (Math.max(o.outWidth, o.outHeight) / s > 2400) s *= 2;
            BitmapFactory.Options o2 = new BitmapFactory.Options(); o2.inSampleSize = s;
            Bitmap b; try (InputStream in = getContentResolver().openInputStream(u)) { b = BitmapFactory.decodeStream(in, null, o2); }
            if (b == null) return null;
            float sc = Math.min(1f, 1600f / Math.max(b.getWidth(), b.getHeight()));
            if (sc < 1f) b = Bitmap.createScaledBitmap(b, Math.round(b.getWidth() * sc), Math.round(b.getHeight() * sc), true);
            ByteArrayOutputStream bo = new ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.JPEG, 85, bo);
            return "data:image/jpeg;base64," + Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) { return null; }
    }

    /** Le pasa a la página el atajo o las fotos pendientes (se usan después del candado). */
    void deliver() {
        if (wv == null || !pageReady || (goTo == null && share == null)) return;
        String js = "(function(){var g=" + (goTo == null ? "null" : JSONObject.quote(goTo)) + ",s=" + (share == null ? "null" : share.toString()) + ";"
                + "if(document.body.classList.contains('locked')||!window.GOTO){window.__goAfterUnlock=g;window.__pendingShare=s}"
                + "else{if(s&&window.__sharePhotos)window.__sharePhotos(s);else if(g)(window.GO_ANY||GOTO)(g)}})()";
        goTo = null; share = null;
        wv.evaluateJavascript(js, null);
    }

    boolean online() {
        try {
            ConnectivityManager cm = getSystemService(ConnectivityManager.class);
            NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
            return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Exception e) { return true; }
    }

    /* ---- diagnóstico: si la página tarda, muestra en pantalla qué está pasando ---- */
    TextView diag; final StringBuilder dlog = new StringBuilder(); long dt0 = 0;
    void dl(String m) {
        runOnUiThread(() -> {
            long t = (System.currentTimeMillis() - dt0) / 100; dlog.append(t / 10).append('.').append(t % 10).append("s  ").append(m).append('\n');
            if (diag != null) diag.setText("🔧 Diagnóstico (toca para ocultar)\n" + dlog);
        });
    }
    void showDiag() { if (flota()) return; runOnUiThread(() -> { if (diag != null) diag.setVisibility(android.view.View.VISIBLE); }); }
    String netInfo() {
        try {
            ConnectivityManager cm = getSystemService(ConnectivityManager.class); Network n = cm.getActiveNetwork();
            if (n == null) return "sin red activa";
            NetworkCapabilities nc = cm.getNetworkCapabilities(n); LinkProperties lp = cm.getLinkProperties(n);
            StringBuilder b = new StringBuilder();
            b.append(nc == null ? "?" : nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ? "wifi" : nc.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) ? "datos" : "otra");
            if (nc != null) b.append(nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) ? " · validada" : " · NO validada");
            if (nc != null && nc.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) b.append(" · VPN");
            if (lp != null) {
                boolean v4 = false, v6 = false; for (android.net.LinkAddress a : lp.getLinkAddresses()) { if (a.getAddress() instanceof java.net.Inet4Address) v4 = true; else v6 = true; }
                b.append(" · ").append(v4 ? "IPv4 " : "").append(v6 ? "IPv6" : "");
                if (Build.VERSION.SDK_INT >= 28) b.append(" · DNS privado ").append(lp.isPrivateDnsActive() ? "sí" : "no");
            }
            return b.toString();
        } catch (Exception e) { return "red ? " + e.getClass().getSimpleName(); }
    }
    void netTest() {
        new Thread(() -> {
            String host = Uri.parse(curHost != null ? curHost : base()).getHost();
            long a = System.currentTimeMillis();
            try { InetAddress[] ips = InetAddress.getAllByName(host); StringBuilder b = new StringBuilder(); for (InetAddress i : ips) b.append(i.getHostAddress()).append(' ');
                dl("DNS " + host + " → " + b.toString().trim() + " (" + (System.currentTimeMillis() - a) + " ms)");
            } catch (Exception e) { dl("DNS falló: " + e); }
            a = System.currentTimeMillis();
            try { HttpURLConnection c = (HttpURLConnection) new URL((curHost != null ? curHost : base()) + "?diag=" + a).openConnection(); c.setConnectTimeout(8000); c.setReadTimeout(8000);
                int code = c.getResponseCode(); InputStream in = c.getInputStream(); byte[] buf = new byte[8192]; long n = 0; int r; while ((r = in.read(buf)) > 0) n += r; in.close();
                dl("prueba directa: HTTP " + code + " · " + (n / 1024) + " KB en " + (System.currentTimeMillis() - a) + " ms");
            } catch (Exception e) { dl("prueba directa falló (" + (System.currentTimeMillis() - a) + " ms): " + e); }
        }).start();
    }

    // Carga la página; si no responde (internet lento o sin permiso de datos) usa la copia guardada y, si tampoco, muestra cómo arreglarlo.
    int loadId = 0; boolean loadErr = false, fromCache = false, visible = false, triedOther = false; String curHost = null;
    /** La ventana flotante abre con la copia guardada para no hacer esperar, si la app la bajó hace menos de un día. */
    void loadHome(String url) { loadHome(url, !online() || flota() && System.currentTimeMillis() - sp.getLong("bajada", 0) < 24 * 3600_000L); }
    void loadHome(String url, boolean cache) {
        if (wv == null) return;
        fromCache = cache; loadErr = false; pageReady = false; visible = false;
        wv.getSettings().setCacheMode(cache ? WebSettings.LOAD_CACHE_ELSE_NETWORK : WebSettings.LOAD_NO_CACHE);
        final int id = ++loadId; final WebView v = wv;
        if (url == null && !cache && !triedOther) { dt0 = System.currentTimeMillis(); dlog.setLength(0); dl("red: " + netInfo()); }
        if (curHost == null || url != null) curHost = base();
        dl("cargando " + (cache ? "(copia guardada)" : "(internet)") + " · " + Uri.parse(curHost).getHost());
        if (flota()) bridgeUrl = home(curHost); // la voz empieza antes de que termine de cargar
        wv.loadUrl(url != null ? url : home(curHost));
        v.postDelayed(() -> { if (wv == v && id == loadId && !pageReady) { showDiag(); netTest(); } }, 6000);
        v.postDelayed(() -> { if (wv == v && id == loadId && !pageReady && !visible) fallback(); }, cache ? 12000 : 6000);
    }
    void fallback() {
        if (wv == null) return;
        if (flota()) { flotaApp(); return; }
        if (!fromCache && !triedOther) { triedOther = true; wv.stopLoading(); curHost = BASE.equals(curHost) ? MIRROR : BASE; dl("probando el otro servidor"); loadHome(null, false); return; }
        if (!fromCache) { wv.stopLoading(); curHost = base(); loadHome(null, true); return; }
        wv.stopLoading(); loadId++;
        String h = "<html><head><meta name='viewport' content='width=device-width,initial-scale=1'></head><body style='margin:0;background:#000000;color:#fff7f0;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center'>"
            + "<div style='padding:28px;max-width:340px'><div style='font-size:54px'>💌</div><h2 style='margin:10px 0 6px'>No pude conectarme</h2>"
            + "<p style='opacity:.85;line-height:1.45'>Revisa tu internet. Si estás con datos, revisa que <b>Nuestro lugar</b> tenga permiso de usar datos móviles:<br><small>Ajustes → Aplicaciones → Nuestro lugar → Datos móviles</small></p>"
            + "<button onclick='AndroidApp.retry()' style='margin-top:14px;border:0;border-radius:999px;padding:14px 28px;background:#e85d84;color:#fff;font-size:16px;font-weight:700'>Reintentar ♥</button></div></body></html>";
        wv.loadDataWithBaseURL(null, h, "text/html", "utf-8", null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (flota()) return;
        Notif.appVisible = true; // lo que llegue mientras la ve, ya lo ve en la página
        cur = this;
        new Thread(() -> Beat.send(getApplicationContext())).start();
        Updater.check(this); // cada vez que la abre (máximo cada 10 min) revisa si hay versión nueva
        Updater.afterOpen(this); // «Se actualizó a la vN»
        // Si estuvo cerrada un rato, carga la versión más nueva de la página.
        // Con algo a medio escribir en «Mi día» no se recarga: se perdería lo adjunto.
        if (wv != null && pausedAt > 0 && System.currentTimeMillis() - pausedAt > 2 * 60 * 1000L)
            wv.evaluateJavascript("!!document.querySelector('#miDiaEditor form')", r -> {
                if (wv == null) return;
                if ("true".equals(r)) { deliver(); return; }
                loadedAt = System.currentTimeMillis(); loadHome(null);
            });
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (oido != null) { callar(); vozJs("__vozCerrar", ""); } // nunca se escucha con la app cerrada
        if (flota()) return;
        try { Updater.onLeave(getApplicationContext()); } catch (Throwable ignored) { } // si ya hay una versión lista, se instala sola al salir
    }

    @Override
    protected void onPause() {
        if (flota()) { super.onPause(); return; }
        Notif.appVisible = false;
        if (cur == this) cur = null;
        pausedAt = System.currentTimeMillis();
        super.onPause();
    }

    void showLinkScreen() {
        if (flota()) { flotaApp(); return; }
        wv = null;
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        l.setPadding(70, 70, 70, 70);
        l.setBackgroundColor(Color.parseColor("#000000"));
        TextView ico = new TextView(this);
        ico.setText("💌");
        ico.setTextSize(54);
        ico.setGravity(Gravity.CENTER);
        TextView t = new TextView(this);
        t.setText(IS_JON ? "Hola Jon 💗\nPega aquí tu link especial de la página" : "Bienvenida a nuestro lugar 💗\nPega aquí el link especial que te mandó Jon");
        t.setTextColor(Color.WHITE);
        t.setTextSize(20);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, 20, 0, 30);
        final EditText e = new EditText(this);
        e.setHint("https://…");
        e.setTextColor(Color.WHITE);
        e.setHintTextColor(Color.parseColor("#99ffffff"));
        e.setSingleLine(true);
        e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        try {
            ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
            if (cm != null && cm.hasPrimaryClip()) {
                ClipData cd = cm.getPrimaryClip();
                CharSequence c = cd != null && cd.getItemCount() > 0 ? cd.getItemAt(0).getText() : null;
                if (c != null && c.toString().contains("#k=")) e.setText(c);
            }
        } catch (Exception ignored) { }
        Button btn = new Button(this);
        btn.setText("Entrar ♥");
        e.setImeOptions(EditorInfo.IME_ACTION_GO);
        e.setOnEditorActionListener((tv, a, ev) -> { btn.performClick(); return true; });
        final TextView err = new TextView(this);
        err.setTextColor(Color.parseColor("#f7c6d3"));
        err.setGravity(Gravity.CENTER);
        err.setPadding(0, 24, 0, 0);
        btn.setAllCaps(false);
        btn.setOnClickListener(v -> {
            String s = e.getText().toString().trim();
            int i = s.indexOf("#k=");
            if (i < 0) { err.setText("Ese no es el link correcto. Pídele a Jon el link especial 💗"); return; }
            String k = s.substring(i + 3).replaceAll("[^A-Za-z0-9_-].*$", "");
            // Un celular recién vinculado necesita el código personal antes de mostrar nada.
            sp.edit().putBoolean("linked", true).putBoolean(Priv.FALTA, true).apply();
            SecureKey.put(this, k);
            showWeb(home());
            loadedAt = System.currentTimeMillis();
        });
        l.addView(ico);
        l.addView(t);
        l.addView(e, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        l.addView(btn);
        l.addView(err);
        if (badLink) err.setText("Ese link no funcionó. Pídele a Jon el link especial y pégalo otra vez 💗");
        ScrollView sv = new ScrollView(this);
        sv.setFillViewport(true);
        sv.setBackgroundColor(Color.parseColor("#000000"));
        sv.addView(l, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(sv);
    }

    void showWeb(String url) {
        wv = new WebView(this);
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        { String bg = sp.getString("barBot", ""); wv.setBackgroundColor(Color.parseColor(bg != null && bg.matches("#[0-9a-fA-F]{6}") ? bg : "#000000")); } // fondo del último tema mientras carga
        if (flota()) wv.setBackgroundColor(Color.TRANSPARENT);
        wv.addJavascriptInterface(new Bridge(), "AndroidApp");
        wv.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (ours(u.toString())) return false;
                // Navegación a otro origen: se abre fuera de la app (solo http/https/mailto/tel y la app autenticadora), nunca en la WebView.
                try {
                    String sc = u.getScheme();
                    if ("https".equals(sc) || "http".equals(sc) || "mailto".equals(sc) || "tel".equals(sc) ) startActivity(new Intent(Intent.ACTION_VIEW, u));
                    else if ("otpauth".equals(sc)) abrirAutenticador(u);
                } catch (Exception ignored) { }
                return true;
            }

            @Override
            public void onPageStarted(WebView v, String url, Bitmap fav) { bridgeUrl = url; if (ours(url)) dl("empezó a cargar"); }

            @Override
            public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) {
                dl("HTTP " + (e != null ? e.getStatusCode() : 0) + " en " + (r != null ? shortU(r.getUrl()) : "?") + (r != null && r.isForMainFrame() ? " (página)" : ""));
                if (r != null && r.isForMainFrame()) {
                    showDiag();
                    // La página no está en este servidor: se abre la copia.
                    if (e != null && e.getStatusCode() == 404 && !fromCache && !triedOther) fallback();
                }
            }

            @Override
            public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) { dl("error de seguridad SSL: " + (e != null ? e.getPrimaryError() : "?") + " en " + (e != null ? e.getUrl() : "")); showDiag(); h.cancel(); }

            @Override
            public void onPageCommitVisible(WebView v, String url) {
                if (ours(url)) dl("la página ya se ve");
                if (ours(url) && !loadErr) { visible = true; triedOther = false; String h = url.startsWith(MIRROR) ? MIRROR : BASE; sp.edit().putString("host", h).apply(); }
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                dl("error " + (e != null ? e.getErrorCode() + " " + e.getDescription() : "?") + " en " + (r != null ? shortU(r.getUrl()) : "?") + (r != null && r.isForMainFrame() ? " (página)" : ""));
                if (r != null && r.isForMainFrame() && v == wv) { showDiag(); loadErr = true; v.post(MainActivity.this::fallback); }
            }

            @Override
            public void onPageFinished(final WebView v, String url) {
                bridgeUrl = url;
                if (edgeOn) pushInset();
                if (loadErr || !ours(url)) return;
                dl("terminó de cargar");
                pageReady = true;
                if (!fromCache) sp.edit().putLong("bajada", System.currentTimeMillis()).apply();
                v.postDelayed(MainActivity.this::deliver, 1500);
                v.postDelayed(MainActivity.this::deliver, 4000);
                String w = sp.getString("who", "");
                if (!w.isEmpty() && ours(url)) {
                    v.evaluateJavascript("(function(){try{if(localStorage.getItem('yo-soy')!=='" + w + "'){localStorage.setItem('yo-soy','" + w + "');location.reload();return 1}}catch(e){}return 0})()", null);
                }
                // Si el link pegado no era el correcto, regresa a la pantalla para pegarlo otra vez.
                v.postDelayed(() -> {
                    if (wv != v) return;
                    v.evaluateJavascript("(document.getElementById('lock')||{}).innerText||''", r -> {
                        if (r != null && r.contains("link no es correcto")) {
                            sp.edit().putBoolean("linked", false).apply();
                            badLink = true;
                            showLinkScreen();
                        }
                    });
                }, 6000);
            }
        });
        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest req) {
                runOnUiThread(() -> {
                    String o = req.getOrigin().toString().replaceAll("/+$", ""); if (!o.equals("https://jonatan-montiel.github.io") && !o.equals("https://ale-meses.vercel.app") && !o.equals("https://nuestrolugar.vercel.app")) { req.deny(); return; }
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) req.grant(req.getResources());
                    else { pendingPerm = req; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 2); }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try {
                    Intent i = p.createIntent();
                    if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    startActivityForResult(i, 3);
                } catch (Exception ex) { fileCb = null; return false; }
                return true;
            }
        });
        FrameLayout root = new FrameLayout(this); root.addView(wv);
        diag = new TextView(this); diag.setTextSize(11); diag.setTextColor(Color.WHITE); diag.setBackgroundColor(Color.parseColor("#E6141414")); diag.setPadding(24, 20, 24, 28);
        diag.setVisibility(android.view.View.GONE); diag.setTextIsSelectable(false);
        diag.setOnClickListener(x -> diag.setVisibility(android.view.View.GONE));
        diag.setOnLongClickListener(x -> { try { ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("diag", dlog.toString())); Toast.makeText(this, "Copiado", Toast.LENGTH_SHORT).show(); } catch (Exception ignored) { } return true; });
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM);
        root.addView(diag, lp);
        setContentView(root);
        loadHome(url);
    }

    boolean bioBusy = false;
    /** Momento (SystemClock.elapsedRealtime) en que la huella o el bloqueo del celular se validó en ESTA Activity; 0 = nunca. */
    volatile long bioAt = 0;
    /** Modo de entrada que espera una huella NUEVA pedida solo para ese cambio (null = ninguno). */
    volatile String entradaPend = null;

    void entradaFin(boolean ok) {
        String m = entradaPend; entradaPend = null;
        if (ok && m != null) ok = sp.edit().putString("entrada", m).commit();
        if (m != null && wv != null && fromOurPage()) wv.evaluateJavascript("window.__entradaCambio&&window.__entradaCambio(" + ok + ")", null);
    }
    static final long BIO_VALID_MS = 30 * 1000L;

    /** Verdadero solo si se validó hace poco; lo consulta la página por el puente (no puede falsificarse desde JS). */
    boolean bioFresh() { long t = bioAt; return t > 0 && android.os.SystemClock.elapsedRealtime() - t <= BIO_VALID_MS; }

    boolean bioAvailable() {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                BiometricManager bm = getSystemService(BiometricManager.class);
                return bm != null && bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS;
            } else if (Build.VERSION.SDK_INT == 29) {
                BiometricManager bm = getSystemService(BiometricManager.class);
                return bm != null && bm.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS;
            } else if (Build.VERSION.SDK_INT == 28) {
                return getPackageManager().hasSystemFeature(PackageManager.FEATURE_FINGERPRINT);
            }
        } catch (Exception ignored) { }
        return false;
    }

    /** El celular tiene patrón, PIN o contraseña de pantalla configurado. */
    boolean deviceSecure() {
        try {
            android.app.KeyguardManager km = (android.app.KeyguardManager) getSystemService(KEYGUARD_SERVICE);
            return km != null && km.isDeviceSecure();
        } catch (Exception e) { return false; }
    }

    /** Se puede usar el candado nativo: huella, o (API 29+) el bloqueo de pantalla del celular como respaldo. */
    boolean nativeLockAvailable() {
        if (Build.VERSION.SDK_INT < 28) return false;
        if (Build.VERSION.SDK_INT >= 29 && deviceSecure()) return true;
        return bioAvailable();
    }

    void askBio() {
        if (bioBusy || !nativeLockAvailable()) return;
        bioBusy = true;
        try {
            BiometricPrompt.Builder b = new BiometricPrompt.Builder(this)
                    .setTitle("Nuestro lugar 💗")
                    .setSubtitle("Desbloquea para entrar");
            if (Build.VERSION.SDK_INT >= 30) {
                // Huella (si hay) o bloqueo de pantalla del celular; el sistema muestra su propio respaldo.
                int auth = BiometricManager.Authenticators.DEVICE_CREDENTIAL;
                if (bioAvailable()) auth |= BiometricManager.Authenticators.BIOMETRIC_WEAK;
                b.setAllowedAuthenticators(auth);
            } else if (Build.VERSION.SDK_INT == 29 && deviceSecure()) {
                b.setDeviceCredentialAllowed(true);
            } else {
                b.setNegativeButton("Cancelar", getMainExecutor(), (d, w) -> { bioBusy = false; entradaFin(false); });
            }
            b.build().authenticate(new CancellationSignal(), getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                    bioBusy = false;
                    bioAt = android.os.SystemClock.elapsedRealtime();
                    if (entradaPend != null) { entradaFin(true); return; }
                    if (wv != null && fromOurPage()) wv.evaluateJavascript("window.__bioOk&&window.__bioOk()", null);
                }
                @Override
                public void onAuthenticationError(int code, CharSequence msg) { bioBusy = false; entradaFin(false); flotaFin(""); }
            });
        } catch (Exception e) { bioBusy = false; entradaFin(false); }
    }

    @Override
    public void onRequestPermissionsResult(int c, String[] p, int[] g) {
        if (c == 5) {
            if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) oirYa(); else ventanaVoz();
            return;
        }
        if (c == 2 && pendingPerm != null) {
            if (g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED) pendingPerm.grant(pendingPerm.getResources());
            else pendingPerm.deny();
            pendingPerm = null;
        }
    }

    /** Entrega a la página lo que se dictó: el texto, "" si no se oyó nada o null si el celular no tiene servicio de voz. */
    private android.speech.SpeechRecognizer oido;

    private static Intent pedirVoz() {
        return new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, "es-MX")
                .putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS, 1);
    }

    /** La ventana de voz de Google: para apps con la página anterior y de respaldo. */
    private void ventanaVoz() {
        callar();
        vozJs("__vozCerrar", "");
        try { startActivityForResult(pedirVoz().putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT, "¿Qué quieres guardar?"), 4); }
        catch (Exception e) { vozFin(null); }
    }

    private void callar() {
        if (oido == null) return;
        oido.destroy();
        oido = null;
    }

    private void vozJs(String f, String arg) {
        if (wv != null && fromOurPage()) wv.evaluateJavascript("window." + f + "&&window." + f + "(" + arg + ")", null);
    }

    private static String primero(Bundle b) {
        java.util.ArrayList<String> t = b == null ? null : b.getStringArrayList(android.speech.SpeechRecognizer.RESULTS_RECOGNITION);
        return t == null || t.isEmpty() || t.get(0) == null ? "" : t.get(0);
    }

    private void oirYa() {
        callar();
        if (!android.speech.SpeechRecognizer.isRecognitionAvailable(this)) { ventanaVoz(); return; }
        final android.speech.SpeechRecognizer este = android.speech.SpeechRecognizer.createSpeechRecognizer(this);
        oido = este;
        este.setRecognitionListener(new android.speech.RecognitionListener() {
            private long nivel;
            @Override public void onReadyForSpeech(Bundle b) { if (oido == este) vozJs("__vozLista", ""); }
            @Override public void onRmsChanged(float db) {
                long ahora = android.os.SystemClock.uptimeMillis();
                if (oido != este || ahora - nivel < 80) return;
                nivel = ahora;
                vozJs("__vozNivel", String.valueOf(Math.max(0, Math.min(1, (db + 2) / 12))));
            }
            @Override public void onPartialResults(Bundle b) {
                String t = primero(b);
                if (oido == este && !t.isEmpty()) vozJs("__vozParcial", JSONObject.quote(t));
            }
            @Override public void onResults(Bundle b) { if (oido == este) { callar(); vozFin(primero(b)); } }
            @Override public void onError(int e) {
                if (oido != este) return;
                if (e == android.speech.SpeechRecognizer.ERROR_NO_MATCH || e == android.speech.SpeechRecognizer.ERROR_SPEECH_TIMEOUT) { callar(); vozFin(""); }
                else ventanaVoz();
            }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onEvent(int t, Bundle b) { }
        });
        try { este.startListening(pedirVoz().putExtra(android.speech.RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)); }
        catch (Exception e) { ventanaVoz(); }
    }

    void vozFin(String texto) {
        if (wv != null && fromOurPage()) wv.evaluateJavascript("window.__voz&&window.__voz(" + (texto == null ? "null" : JSONObject.quote(texto)) + ")", null);
    }

    @Override
    protected void onActivityResult(int c, int r, Intent d) {
        if (c == 4) {
            java.util.ArrayList<String> t = r == RESULT_OK && d != null ? d.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS) : null;
            if (r != RESULT_CANCELED) vozFin(t == null || t.isEmpty() ? "" : t.get(0));
            else flotaFin("");
            return;
        }
        if (c == 3 && fileCb != null) {
            Uri[] res = null;
            if (r == RESULT_OK && d != null) {
                if (d.getClipData() != null) {
                    ClipData cd = d.getClipData();
                    res = new Uri[cd.getItemCount()];
                    for (int i = 0; i < cd.getItemCount(); i++) res[i] = cd.getItemAt(i).getUri();
                } else if (d.getData() != null) res = new Uri[]{d.getData()};
            }
            final ValueCallback<Uri[]> cb = fileCb;
            fileCb = null;
            if (res == null) { cb.onReceiveValue(null); return; }
            final Uri[] picked = res;
            // El WebView no sabe leer HEIF: lo convertimos a JPEG aquí, fuera del hilo principal.
            new Thread(() -> {
                Uri[] out = picked.clone();
                for (int i = 0; i < out.length; i++) {
                    try { Uri jpg = heifToJpeg(out[i], i); if (jpg != null) out[i] = jpg; } catch (Throwable ignored) { }
                }
                runOnUiThread(() -> cb.onReceiveValue(out));
            }).start();
        } else super.onActivityResult(c, r, d);
    }

    /** Quita las copias sin cifrar de los adjuntos que se abrieron antes. */
    void borrarAbiertos() {
        java.io.File[] old = new java.io.File(getCacheDir(), "share").listFiles((d, n) -> n.startsWith("nota_"));
        if (old != null) for (java.io.File f : old) f.delete();
    }

    /** Si la foto es HEIF/HEIC, la guarda como JPEG en cache/share/ y la entrega por ShareProvider. */
    Uri heifToJpeg(Uri u, int i) throws Exception {
        if (Build.VERSION.SDK_INT < 28 || u == null) return null;
        String type = getContentResolver().getType(u), name = "";
        try (android.database.Cursor cur = getContentResolver().query(u, new String[]{android.provider.OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cur != null && cur.moveToFirst() && cur.getString(0) != null) name = cur.getString(0).toLowerCase(java.util.Locale.ROOT);
        } catch (Exception ignored) { }
        boolean heif = (type != null && type.toLowerCase(java.util.Locale.ROOT).matches("image/hei[cf](-sequence)?")) || name.matches(".*\\.hei[cf]$");
        if (!heif) return null;
        Bitmap bmp = android.graphics.ImageDecoder.decodeBitmap(android.graphics.ImageDecoder.createSource(getContentResolver(), u), (dec, info, src) -> {
            dec.setAllocator(android.graphics.ImageDecoder.ALLOCATOR_SOFTWARE);
            int w = info.getSize().getWidth(), h = info.getSize().getHeight(), max = Math.max(w, h);
            if (max > 3000) dec.setTargetSize(Math.round(w * 3000f / max), Math.round(h * 3000f / max));
        });
        java.io.File dir = new java.io.File(getCacheDir(), "share");
        if (!dir.isDirectory() && !dir.mkdirs()) return null;
        java.io.File[] old = dir.listFiles((x, n) -> n.startsWith("heif_"));
        if (old != null) for (java.io.File f : old) if (System.currentTimeMillis() - f.lastModified() > 3600_000L) f.delete();
        java.io.File f = new java.io.File(dir, "heif_" + System.currentTimeMillis() + "_" + i + ".jpg");
        try (java.io.FileOutputStream o = new java.io.FileOutputStream(f)) { bmp.compress(Bitmap.CompressFormat.JPEG, 92, o); }
        bmp.recycle();
        return Uri.parse("content://" + getPackageName() + ".share/" + f.getName());
    }

    @Override
    public void onBackPressed() {
        if (wv != null && wv.canGoBack()) wv.goBack();
        else super.onBackPressed();
    }

    String shortU(Uri u) { String x = u.toString(); x = x.replaceAll("#.*$", ""); return x.length() > 70 ? x.substring(0, 70) + "…" : x; }

    /** Barra de arriba y de abajo del color del tema que eligieron en la página. */
    void applyBars(String top, String bot, boolean lightTop, boolean lightBot) {
        try {
            if (top == null || !top.matches("#[0-9a-fA-F]{6}") || bot == null || !bot.matches("#[0-9a-fA-F]{6}")) return;
            android.view.Window w = getWindow();
            w.setStatusBarColor(Color.parseColor(top));
            w.setNavigationBarColor(Color.parseColor(bot));
            w.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.parseColor(bot)));
            android.view.View d = w.getDecorView();
            int f = d.getSystemUiVisibility();
            f = lightTop ? (f | android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR) : (f & ~android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
            if (Build.VERSION.SDK_INT >= 26) f = lightBot ? (f | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR) : (f & ~android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            d.setSystemUiVisibility(f);
        } catch (Exception ignored) { }
    }

    /** La página se dibuja también detrás de la barra de arriba (con sus corazones); abajo queda del color del tema. */
    boolean edgeOn = false; int topInsetPx = 0;
    void applyEdge(String bot, boolean lightTop, boolean lightBot) {
        try {
            if (bot == null || !bot.matches("#[0-9a-fA-F]{6}")) return;
            android.view.Window w = getWindow();
            edgeOn = true;
            w.setStatusBarColor(Color.TRANSPARENT);
            int fondo = flota() ? Color.TRANSPARENT : Color.parseColor(bot);
            w.setNavigationBarColor(fondo);
            w.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(fondo));
            android.view.View d = w.getDecorView();
            if (Build.VERSION.SDK_INT >= 30) {
                w.setDecorFitsSystemWindows(false); // nosotros acomodamos el teclado y la barra de abajo
                android.view.WindowInsetsController c = w.getInsetsController();
                if (c != null) {
                    int m = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    c.setSystemBarsAppearance((lightTop ? android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS : 0) | (lightBot ? android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS : 0), m);
                }
            } else {
                int f = d.getSystemUiVisibility() | android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE | android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
                f = lightTop ? (f | android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR) : (f & ~android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
                if (Build.VERSION.SDK_INT >= 26) f = lightBot ? (f | android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR) : (f & ~android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
                d.setSystemUiVisibility(f);
            }
            final android.view.View root = findViewById(android.R.id.content);
            if (root != null) {
                root.setOnApplyWindowInsetsListener((v, ins) -> {
                    int b;
                    if (Build.VERSION.SDK_INT >= 30) {
                        b = ins.getInsets(flota() ? android.view.WindowInsets.Type.ime() : android.view.WindowInsets.Type.ime() | android.view.WindowInsets.Type.navigationBars()).bottom;
                        topInsetPx = ins.getInsets(android.view.WindowInsets.Type.statusBars()).top;
                    } else { b = ins.getSystemWindowInsetBottom(); topInsetPx = ins.getSystemWindowInsetTop(); }
                    v.setPadding(0, 0, 0, b);
                    pushInset();
                    return ins;
                });
                root.requestApplyInsets();
            }
        } catch (Exception ignored) { }
    }
    int topInsetDp() { float dn = getResources().getDisplayMetrics().density; return dn > 0 ? Math.round(topInsetPx / dn) : 0; }
    void pushInset() {
        final WebView v = wv; if (v == null) return;
        final String js = "document.documentElement.style.setProperty('--sat','" + topInsetDp() + "px')";
        v.post(() -> { try { v.evaluateJavascript(js, null); } catch (Exception ignored) { } });
    }

    class Bridge {
        @JavascriptInterface
        public void setEdge(String bot, boolean lightTop, boolean lightBot) { if (!fromOurPage()) { return; }
            if (bot == null || !bot.matches("#[0-9a-fA-F]{6}")) return;
            sp.edit().putBoolean("edge", true).putString("barBot", bot).putBoolean("barLT", lightTop).putBoolean("barLB", lightBot).apply();
            runOnUiThread(() -> applyEdge(bot, lightTop, lightBot));
        }
        @JavascriptInterface
        public int statusInset() { if (!fromOurPage()) { return 0; } return topInsetDp(); }
        @JavascriptInterface
        public void setBars(String top, String bot, boolean lightTop, boolean lightBot) { if (!fromOurPage()) { return; }
            if (top == null || bot == null || !top.matches("#[0-9a-fA-F]{6}") || !bot.matches("#[0-9a-fA-F]{6}")) return;
            sp.edit().putString("barTop", top).putString("barBot", bot).putBoolean("barLT", lightTop).putBoolean("barLB", lightBot).apply();
            runOnUiThread(() -> applyBars(top, bot, lightTop, lightBot));
        }
        /** Último intento de actualización (paso, error, hora) para la línea «Última actualización» de la página. */
        @JavascriptInterface
        public String updInfo() { if (!fromOurPage()) { return ""; } return Updater.info(MainActivity.this); }

        @JavascriptInterface
        public void abrirPermiso() {
            if (!fromOurPage()) return;
            runOnUiThread(() -> {
                if (cur == MainActivity.this && fromOurPage()) Updater.openUnknownSources(MainActivity.this);
            });
        }

        @JavascriptInterface
        public void abrirBloqueador() {
            if (!fromOurPage()) return;
            runOnUiThread(() -> {
                if (cur == MainActivity.this && fromOurPage()) Updater.openSecuritySettings(MainActivity.this);
            });
        }

        @JavascriptInterface
        public int appVersion() { if (!fromOurPage()) { return 0; } try { android.content.pm.PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0); return (int) (Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode); } catch (Exception e) { return 0; } }

        @JavascriptInterface
        public String appVersionName() {
            return fromOurPage() ? BuildConfig.VERSION_NAME : "";
        }

        @JavascriptInterface
        public boolean startManualUpdate(int vc) {
            if (!fromOurPage()) return false;
            runOnUiThread(() -> Updater.checkManual(MainActivity.this, vc));
            return true;
        }

        @JavascriptInterface
        public boolean imprimir() {
            if (!fromOurPage()) return false;
            PrintManager manager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
            if (manager == null) return false;
            runOnUiThread(() -> {
                if (isFinishing() || !fromOurPage() || wv == null || !ours(wv.getUrl())) return;
                try {
                    String name = "Nuestro libro del año";
                    manager.print(name, wv.createPrintDocumentAdapter(name), new PrintAttributes.Builder().build());
                } catch (RuntimeException e) {
                    Toast.makeText(MainActivity.this, "Ábrelo desde el navegador para guardarlo en PDF", Toast.LENGTH_LONG).show();
                }
            });
            return true;
        }

        /* ---- Compartir en WhatsApp, Facebook, Instagram… ---- */
        @JavascriptInterface
        public boolean shareImage(String b64, String text) { if (!fromOurPage()) { return false; }
            try {
                byte[] data = Base64.decode(b64.replaceFirst("^data:[^,]*,", ""), Base64.DEFAULT);
                java.io.File dir = new java.io.File(getCacheDir(), "share"); dir.mkdirs();
                java.io.File[] old = dir.listFiles(); if (old != null) for (java.io.File o : old) if (System.currentTimeMillis() - o.lastModified() > 3600000L) o.delete();
                String name = "nl" + System.currentTimeMillis() + ".jpg";
                try (java.io.FileOutputStream os = new java.io.FileOutputStream(new java.io.File(dir, name))) { os.write(data); }
                Uri u = Uri.parse("content://" + getPackageName() + ".share/" + name);
                Intent i = new Intent(Intent.ACTION_SEND).setType("image/jpeg").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
                i.setClipData(ClipData.newRawUri("", u));
                final Intent ch = Intent.createChooser(i, "Compartir 💗");
                runOnUiThread(() -> { try { startActivity(ch); } catch (Exception ignored) { } });
                return true;
            } catch (Exception e) { return false; }
        }

        /** Abre un adjunto de una nota con la app del celular que lo entienda. La copia sin cifrar solo vive en la caché. */
        @JavascriptInterface
        public boolean abrirArchivo(String b64, String nombre, String tipo) { if (!fromOurPage()) { return false; }
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                java.io.File dir = new java.io.File(getCacheDir(), "share"); dir.mkdirs();
                borrarAbiertos();
                String limpio = nombre == null ? "" : nombre.replaceAll("[^A-Za-z0-9._-]+", "_").replaceAll("\\.{2,}", ".");
                String name = "nota_" + System.currentTimeMillis() + "_" + limpio.substring(Math.max(0, limpio.length() - 80));
                try (java.io.FileOutputStream os = new java.io.FileOutputStream(new java.io.File(dir, name))) { os.write(data); }
                Uri u = Uri.parse("content://" + getPackageName() + ".share/" + name);
                startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, tipo).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                return true;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public boolean shareText(String text) { if (!fromOurPage()) { return false; }
            try {
                final Intent ch = Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Compartir 💗");
                runOnUiThread(() -> { try { startActivity(ch); } catch (Exception ignored) { } });
                return true;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public void saveKey(String k) { if (!fromOurPage()) { return; } if (k != null && k.matches("[A-Za-z0-9_-]{40,}") && !k.equals(SecureKey.get(MainActivity.this))) SecureKey.put(MainActivity.this, k); }

        /** Sesión personal: {sid, m, …} cifrado con Keystore, igual para los dos servidores. «falta» indica que este celular debe pedir el código. */
        @JavascriptInterface
        public String privGet() { return fromOurPage() ? Priv.leer(MainActivity.this) : "{}"; }

        @JavascriptInterface
        public boolean privSet(String json) { return fromOurPage() && Priv.guardar(MainActivity.this, json); }

        @JavascriptInterface
        public void privClear() { if (fromOurPage()) Priv.cerrar(MainActivity.this); }

        /** Abre el dictado del celular para el asistente; la respuesta llega a window.__voz. La app no graba ni guarda el audio. */
        @JavascriptInterface
        public boolean escuchar() {
            if (!fromOurPage()) return false;
            runOnUiThread(() -> ventanaVoz());
            return true;
        }

        /** Escucha sin la ventana de Google: la página dibuja la suya con __vozLista, __vozParcial y __vozNivel; termina en __voz. */
        @JavascriptInterface
        public boolean oir() {
            if (!fromOurPage()) return false;
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) oirYa();
                else requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 5);
            });
            return true;
        }

        /** La página se abrió desde el widget, transparente sobre la pantalla de inicio. No depende de la página: solo dice cómo dibujarse. */
        @JavascriptInterface
        public boolean flotante() { return flota(); }

        /** Cierra la ventana flotante; si se guardó algo, lo dice con un mensaje breve. */
        @JavascriptInterface
        public void flotaFin(String mensaje) { if (fromOurPage()) runOnUiThread(() -> MainActivity.this.flotaFin(mensaje)); }

        /** Sigue en la app completa (falta la sesión, actualizar o la página no cargó). */
        @JavascriptInterface
        public void flotaApp() { if (fromOurPage()) runOnUiThread(() -> MainActivity.this.flotaApp()); }

        /** true: ya terminé de hablar, manda el texto. false: cancelar. */
        @JavascriptInterface
        public void oirFin(boolean enviar) {
            if (!fromOurPage()) return;
            runOnUiThread(() -> { if (!enviar) callar(); else if (oido != null) oido.stopListening(); });
        }

        /** Programa un aviso de «Mi día» de ejemplo; si falta el permiso de pantalla completa, abre su ajuste. */
        @JavascriptInterface
        public boolean ejemploRecordatorio() {
            if (!fromOurPage()) return false;
            if (Reminder.ejemplo(MainActivity.this)) return true;
            if (Build.VERSION.SDK_INT >= 34) runOnUiThread(() -> {
                Toast.makeText(MainActivity.this, "Permite los avisos de pantalla completa, regresa y toca el botón otra vez", Toast.LENGTH_LONG).show();
                try { startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getPackageName()))); }
                catch (android.content.ActivityNotFoundException ignored) { }
            });
            return false;
        }

        /** Lista ordenada [{t: ms, x: texto, k: tipo}] de los próximos avisos privados. */
        @JavascriptInterface
        public boolean setRecordatorios(String json) { return fromOurPage() && Reminder.guardar(MainActivity.this, json); }

        @JavascriptInterface
        public void diag(String m) { if (!fromOurPage()) { return; } dl("página: " + m); }

        @JavascriptInterface
        public void retry() { if (!fromOurPage()) { return; } runOnUiThread(() -> { triedOther = false; curHost = base(); loadHome(null, false); }); }

        @JavascriptInterface
        public void setTopic(String t) { if (!fromOurPage()) { return; }
            String nt = t == null ? "" : t.trim();
            boolean changed = !nt.equals(sp.getString("topic", ""));
            sp.edit().putString("topic", nt).apply();
            PollJob.schedule(MainActivity.this);
            if (changed) stopService(new Intent(MainActivity.this, StreamService.class));
            StreamService.start(MainActivity.this);
        }

        @JavascriptInterface
        public void relink() {
            if (!fromOurPage()) { return; }
            runOnUiThread(() -> {
                if (isFinishing() || relinkDialog != null) return;
                try {
                    relinkDialog = new android.app.AlertDialog.Builder(MainActivity.this)
                        .setTitle("¿Desvincular?")
                        .setMessage("Se borrará el link especial guardado en este celular y tendrás que pegarlo otra vez.")
                        .setNegativeButton("Cancelar", null)
                        .setPositiveButton("Desvincular", (d, w) -> {
                            Priv.cerrar(MainActivity.this);
                            SecureKey.wipe(MainActivity.this);
                            sp.edit().clear().apply();
                            Notif.clearPequenos(MainActivity.this);
                            stopService(new Intent(MainActivity.this, StreamService.class));
                            showLinkScreen();
                        })
                        .setOnDismissListener(d -> relinkDialog = null)
                        .show();
                } catch (Exception e) { relinkDialog = null; }
            });
        }

        /** Página inactiva con «pedirle que desinstale»: solo abre la ventana de Android para desinstalar
         *  (ella decide). No borra nada. La app de Jon nunca lo hace. */
        @JavascriptInterface
        public void pedirDesinstalar() {
            if (!fromOurPage() || IS_JON) { return; }
            runOnUiThread(() -> {
                if (isFinishing() || !fromOurPage()) return;
                try { startActivity(new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) { }
            });
        }

        @JavascriptInterface
        public boolean isApp() { if (!fromOurPage()) { return false; } return true; }

        @JavascriptInterface
        public boolean hasBio() { if (!fromOurPage()) { return false; } return nativeLockAvailable(); }
        /** true solo si la huella o el bloqueo del celular se validó en esta Activity hace menos de BIO_VALID_MS. */
        @JavascriptInterface
        public boolean bioOk() { if (!fromOurPage()) { return false; } return bioFresh(); }

        /** Cómo entrar en este celular: huella, codigo o directo. Lo guarda la app (igual para los dos servidores).
         *  Quitar la huella solo se permite con una huella o bloqueo del celular recién validado. */
        @JavascriptInterface
        public String entrada() {
            if (!fromOurPage()) return "huella";
            String m = sp.getString("entrada", "huella");
            return "codigo".equals(m) || "directo".equals(m) ? m : "huella";
        }

        /** Cambia el modo. Volver a huella es inmediato; quitarla abre una huella nueva solo para este cambio
         *  y el resultado llega a window.__entradaCambio(ok). */
        @JavascriptInterface
        public boolean pedirEntrada(String m) {
            if (!fromOurPage() || m == null) return false;
            // volver a huella anula cualquier cambio que esperaba su huella (un éxito tardío ya no lo aplica)
            if ("huella".equals(m)) { entradaPend = null; return sp.edit().putString("entrada", "huella").commit(); }
            if (!"codigo".equals(m) && !"directo".equals(m)) return false;
            runOnUiThread(() -> {
                if (bioBusy || entradaPend != null || !nativeLockAvailable()) {
                    if (wv != null && fromOurPage()) wv.evaluateJavascript("window.__entradaCambio&&window.__entradaCambio(false)", null);
                    return;
                }
                entradaPend = m;
                askBio();
            });
            return true;
        }
        @JavascriptInterface
        public void setOther(String topic, String myName) { if (!fromOurPage()) { return; } sp.edit().putString("other", topic == null ? "" : topic.trim()).putString("myName", myName == null ? "" : myName).apply(); }

        @JavascriptInterface
        public void setLocks(String json) {
            if (!IS_JON || !fromOurPage() || json == null || json.length() > 8192) return;
            try {
                JSONObject parsed = new JSONObject(json);
                if (parsed.optJSONObject("allowed") != null) {
                    sp.edit().putString(AvisosAle.PREF, parsed.toString()).apply();
                }
            } catch (org.json.JSONException ignored) {}
        }

        @JavascriptInterface
        public int takeExtrano() {
            if (!fromOurPage()) return 0;
            synchronized (Action.class) {
                int n = sp.getInt("pendExtrano", 0);
                sp.edit().putInt("pendExtrano", 0).apply();
                return n;
            }
        }

        @JavascriptInterface
        public boolean getJuntarAvisos() {
            return fromOurPage() && sp.getBoolean(Notif.JUNTAR_AVISOS, true);
        }

        @JavascriptInterface
        public boolean setJuntarAvisos(boolean on) {
            return fromOurPage() && Notif.setJuntarAvisos(MainActivity.this, on);
        }

        @JavascriptInterface
        public boolean setImportantes(String json) {
            return IS_JON && fromOurPage() && Notif.setImportantes(sp, json);
        }

        @JavascriptInterface
        public String getSilencio() {
            if (!fromOurPage()) return "{}";
            return sp.getString("silencio", "{}");
        }

        @JavascriptInterface
        public boolean setSilencio(String json) {
            if (!fromOurPage()) return false;
            return Notif.setSilencio(sp, json);
        }

        @JavascriptInterface
        public String avisosLog() {
            if (!fromOurPage()) return "{}";
            return Notif.avisosLog(sp);
        }

        @JavascriptInterface
        public String saveFile(String name, String text) { if (!fromOurPage()) { return ""; }
            try {
                byte[] data = text.getBytes("UTF-8");
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    try (OutputStream os = getContentResolver().openOutputStream(u)) { os.write(data); }
                    return "Descargas/" + name;
                } else {
                    java.io.File f = new java.io.File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name);
                    try (OutputStream os = new java.io.FileOutputStream(f)) { os.write(data); }
                    return f.getAbsolutePath();
                }
            } catch (Exception e) { return ""; }
        }


        @JavascriptInterface
        public void bio() { if (!fromOurPage()) { return; } runOnUiThread(MainActivity.this::askBio); }
    }
}
