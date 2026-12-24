package com.jon.nuestrolugar;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/** Botón de la pantalla de inicio: abre la app en el asistente (después del candado). No muestra ningún dato. */
public class AsistenteWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        Intent i = new Intent(c, MainActivity.class).setAction("asistente").putExtra("ir", "asistente")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_asistente);
        v.setOnClickPendingIntent(R.id.asistente, PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(ids, v);
    }
}
