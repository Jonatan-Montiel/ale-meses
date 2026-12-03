package com.jon.nuestrolugar;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.view.View;
import android.widget.RemoteViews;

import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class WidgetFoto extends AppWidgetProvider {
    static final String ARCHIVO = "foto-dia.jpg";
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

    private static synchronized void draw(Context c, AppWidgetManager m, int[] ids) {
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
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(archivo.getPath(), options);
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
        return BitmapFactory.decodeFile(archivo.getPath(), options);
    }
}
