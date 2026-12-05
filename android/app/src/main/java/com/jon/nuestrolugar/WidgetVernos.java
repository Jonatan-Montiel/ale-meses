package com.jon.nuestrolugar;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import java.util.Calendar;

/** Cuenta regresiva a la misma fecha que la tarjeta de Inicio. */
public class WidgetVernos extends AppWidgetProvider {
    private static final String DATE = "vernos-widget-date";
    private static final String HIDDEN = "vernos-widget-hidden";

    static synchronized boolean setDate(Context c, String date, boolean hidden) {
        if (!hidden && (date == null || (!date.isEmpty() && !validDate(date)))) return false;
        SharedPreferences.Editor edit = Loc.sp(c).edit().putBoolean(HIDDEN, hidden);
        if (hidden || date.isEmpty()) {
            edit.remove(DATE);
        } else {
            try {
                byte[] key = Loc.key(c);
                if (key == null) return false;
                edit.putString(DATE, Loc.enc(key, date));
            } catch (Exception ignored) {
                return false;
            }
        }
        boolean saved = edit.commit();
        refresh(c);
        return saved;
    }

    private static boolean validDate(String date) {
        if (!date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) return false;
        Calendar d = WidgetCuenta.parse(date);
        if (d == null) return false;
        d.setLenient(false);
        try { d.getTimeInMillis(); return true; }
        catch (IllegalArgumentException ignored) { return false; }
    }

    static void refresh(Context c) {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        draw(c, manager, manager.getAppWidgetIds(new ComponentName(c, WidgetVernos.class)));
    }

    @Override public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        draw(c, manager, ids);
    }

    private static synchronized void draw(Context c, AppWidgetManager manager, int[] ids) {
        if (ids.length == 0) return;
        SharedPreferences sp = Loc.sp(c);
        boolean hidden = sp.getBoolean(HIDDEN, true);
        CharSequence text = c.getText(hidden ? R.string.widget_vernos_neutro : R.string.widget_vernos_sin_fecha);
        String encrypted = sp.getString(DATE, "");
        if (!hidden && !encrypted.isEmpty()) {
            try {
                byte[] key = Loc.key(c);
                if (key != null) {
                    Calendar date = WidgetCuenta.parse(Loc.dec(key, encrypted));
                    if (date != null) {
                        int days = (int) WidgetCuenta.days(WidgetCuenta.today(), date);
                        if (days == 0) text = c.getText(R.string.widget_vernos_hoy);
                        else if (days > 0) text = c.getResources().getQuantityString(R.plurals.widget_vernos_dias, days, days);
                    }
                }
            } catch (Exception ignored) { }
        }
        RemoteViews views = new RemoteViews(c.getPackageName(), R.layout.widget_vernos);
        views.setTextViewText(R.id.vernosTexto, text);
        Intent open = new Intent(c, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (!hidden) open.putExtra("ir", "vernos");
        views.setOnClickPendingIntent(R.id.vernosRoot, PendingIntent.getActivity(c, 27, open,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        manager.updateAppWidget(ids, views);
    }
}
