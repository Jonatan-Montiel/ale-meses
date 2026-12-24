package com.jon.nuestrolugar;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/** Botón de la pantalla de inicio: abre el asistente encima, sin entrar a la app. No muestra ningún dato. */
public class AsistenteWidget extends AppWidgetProvider {
    int diseno() { return R.layout.widget_asistente; }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        // Cada toque abre una ventana nueva: la anterior puede seguir enviando lo que guardó.
        Intent i = new Intent(c, AsistenteActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_MULTIPLE_TASK);
        RemoteViews v = new RemoteViews(c.getPackageName(), diseno());
        v.setOnClickPendingIntent(R.id.asistente, PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(ids, v);
    }
}
