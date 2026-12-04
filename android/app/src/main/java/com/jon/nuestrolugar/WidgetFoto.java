package com.jon.nuestrolugar;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.system.Os;
import android.util.Base64;
import android.view.View;
import android.widget.RemoteViews;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class WidgetFoto extends AppWidgetProvider {
    static final String ARCHIVO = "foto-dia.bin";
    static final String TEXTO = "foto-dia-t";
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        PendingResult result = goAsync();
        worker.execute(() -> {
            try {
                draw(c, m, ids);
            } catch (RuntimeException ignored) {
            } finally {
                result.finish();
            }
        });
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        draw(c, m, m.getAppWidgetIds(new ComponentName(c, WidgetFoto.class)));
    }

    static synchronized void migrarFotoAnterior(Context c) {
        File dir = c.getFilesDir();
        File anterior = new File(dir, "foto-dia.jpg");
        File destino = new File(dir, ARCHIVO);
        if (!anterior.isFile() || destino.exists()) return;
        byte[] key = Loc.key(c);
        if (key == null) return;

        File temporal = new File(dir, ARCHIVO + ".tmp");
        try {
            byte[] bytes = leerBytes(anterior, 450000);
            String b64 = Base64.encodeToString(bytes, Base64.NO_WRAP);
            byte[] cifrado = Loc.enc(key, b64).getBytes(StandardCharsets.US_ASCII);
            try (FileOutputStream salida = new FileOutputStream(temporal)) {
                salida.write(cifrado);
                salida.getFD().sync();
            }
            if (!Arrays.equals(bytes, descifrarFoto(temporal, key))) return;
            Os.rename(temporal.getPath(), destino.getPath());
            anterior.delete();
            new File(dir, "foto-dia.jpg.tmp").delete();
        } catch (Exception ignored) {
        } finally {
            temporal.delete();
        }
    }

    static synchronized boolean borrarFoto(Context c) {
        File anterior = new File(c.getFilesDir(), "foto-dia.jpg");
        if (anterior.exists() && !anterior.delete()) return false;
        new File(c.getFilesDir(), "foto-dia.jpg.tmp").delete();
        File foto = new File(c.getFilesDir(), ARCHIVO);
        if (foto.exists() && !foto.delete()) return false;
        boolean guardado = Loc.sp(c).edit().remove(TEXTO).commit();
        try { refresh(c); } catch (RuntimeException ignored) { }
        return guardado;
    }

    private static synchronized void draw(Context c, AppWidgetManager m, int[] ids) {
        migrarFotoAnterior(c);
        if (ids.length == 0) return;
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_foto);
        Bitmap foto = loadPhoto(c);
        String titulo = foto == null ? c.getString(R.string.widget_foto_sin_foto)
                : c.getSharedPreferences("nl", Context.MODE_PRIVATE).getString(TEXTO, "");
        v.setImageViewBitmap(R.id.fotoImagen, foto);
        v.setViewVisibility(R.id.fotoImagen, foto == null ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.fotoTexto, titulo);
        v.setViewVisibility(R.id.fotoTexto, titulo.isEmpty() ? View.GONE : View.VISIBLE);

        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        v.setOnClickPendingIntent(R.id.fotoRoot, PendingIntent.getActivity(c, 26, i,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        m.updateAppWidget(ids, v);
    }

    private static Bitmap loadPhoto(Context c) {
        File archivo = new File(c.getFilesDir(), ARCHIVO);
        if (!archivo.isFile()) return null;
        byte[] bytes;
        byte[] key = Loc.key(c);
        if (key == null) return null;
        try {
            bytes = descifrarFoto(archivo, key);
        } catch (Exception ignored) {
            return null;
        }
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        if (options.outWidth <= 0 || options.outHeight <= 0) return null;

        int width = options.outWidth;
        int height = options.outHeight;
        options.inSampleSize = 1;
        // Deja margen para el texto y las demás propiedades de RemoteViews.
        while (Math.max(width, height) > 800 || (long) width * height > 360000) {
            options.inSampleSize *= 2;
            width = (width + 1) / 2;
            height = (height + 1) / 2;
        }
        options.inJustDecodeBounds = false;
        options.inPreferredConfig = Bitmap.Config.RGB_565;
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
    }

    private static byte[] descifrarFoto(File archivo, byte[] key) throws Exception {
        String cifrado = new String(leerBytes(archivo, 810000), StandardCharsets.US_ASCII);
        return Base64.decode(Loc.dec(key, cifrado), Base64.DEFAULT);
    }

    private static byte[] leerBytes(File archivo, int limite) throws IOException {
        try (FileInputStream in = new FileInputStream(archivo);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] chunk = new byte[8192];
            int count;
            while ((count = in.read(chunk)) != -1) {
                if (out.size() + count > limite) throw new IOException("Foto demasiado grande");
                out.write(chunk, 0, count);
            }
            return out.toByteArray();
        }
    }
}
