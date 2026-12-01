package com.jon.nuestrolugar;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.StyleSpan;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

/** Mini calendario y agenda con las ocurrencias que prepara la página. */
public class WidgetCalendario extends AppWidgetProvider {
    private static final Locale ES_MX = new Locale("es", "MX");
    private static final int[] DAYS = {
        R.id.calWidgetDay1, R.id.calWidgetDay2, R.id.calWidgetDay3, R.id.calWidgetDay4, R.id.calWidgetDay5, R.id.calWidgetDay6, R.id.calWidgetDay7,
        R.id.calWidgetDay8, R.id.calWidgetDay9, R.id.calWidgetDay10, R.id.calWidgetDay11, R.id.calWidgetDay12, R.id.calWidgetDay13, R.id.calWidgetDay14,
        R.id.calWidgetDay15, R.id.calWidgetDay16, R.id.calWidgetDay17, R.id.calWidgetDay18, R.id.calWidgetDay19, R.id.calWidgetDay20, R.id.calWidgetDay21,
        R.id.calWidgetDay22, R.id.calWidgetDay23, R.id.calWidgetDay24, R.id.calWidgetDay25, R.id.calWidgetDay26, R.id.calWidgetDay27, R.id.calWidgetDay28,
        R.id.calWidgetDay29, R.id.calWidgetDay30, R.id.calWidgetDay31, R.id.calWidgetDay32, R.id.calWidgetDay33, R.id.calWidgetDay34, R.id.calWidgetDay35,
        R.id.calWidgetDay36, R.id.calWidgetDay37, R.id.calWidgetDay38, R.id.calWidgetDay39, R.id.calWidgetDay40, R.id.calWidgetDay41, R.id.calWidgetDay42
    };

    private static final int[] AGENDA = {R.id.calWidgetEvent1, R.id.calWidgetEvent2, R.id.calWidgetEvent3};

    @Override public void onUpdate(Context c, AppWidgetManager manager, int[] ids) {
        for (int id : ids) draw(c, manager, id);
    }

    static void refresh(Context c) {
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        for (int id : manager.getAppWidgetIds(new ComponentName(c, WidgetCalendario.class))) {
            draw(c, manager, id);
        }
    }

    private static JSONArray read(Context c) {
        try {
            return new JSONArray(c.getSharedPreferences("nl", Context.MODE_PRIVATE).getString("calendario", ""));
        } catch (JSONException e) {
            return null;
        }
    }

    private static int marker(String color) {
        switch (color) {
            case "vino": return 0xfff189b1;
            case "dorado": return 0xffffd688;
            case "azul": return 0xffa8cbff;
            case "verde": return 0xffa5e2b3;
            case "lila": return 0xffd6b8ff;
            default: return 0xfff7c6d3;
        }
    }

    private static void draw(Context c, AppWidgetManager manager, int id) {
        RemoteViews views = new RemoteViews(c.getPackageName(), R.layout.widget_calendario);
        Calendar today = WidgetCuenta.today();
        Calendar first = (Calendar) today.clone();
        first.set(Calendar.DAY_OF_MONTH, 1);
        SimpleDateFormat month = new SimpleDateFormat("MMMM yyyy", ES_MX);
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        SimpleDateFormat weekday = new SimpleDateFormat("EEE d", ES_MX);
        SimpleDateFormat clock = new SimpleDateFormat("HH:mm", Locale.US);
        for (SimpleDateFormat format : new SimpleDateFormat[]{month, iso, weekday, clock}) {
            format.setTimeZone(WidgetCuenta.MX);
        }
        String name = month.format(today.getTime());
        views.setTextViewText(R.id.calWidgetMonth, name.substring(0, 1).toUpperCase(ES_MX) + name.substring(1));
        String todayKey = iso.format(today.getTime());
        String monthKey = todayKey.substring(0, 7);
        String now = clock.format(new java.util.Date());
        int[] marks = new int[32];
        JSONArray events = read(c);
        String[] upcoming = new String[AGENDA.length];
        int count = 0;
        for (int i = 0; events != null && i < events.length() && i < 120; i++) {
            JSONObject event = events.optJSONObject(i);
            if (event == null) continue;
            String f = event.optString("f"), h = event.optString("h");
            if (!f.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) continue;
            Calendar date = WidgetCuenta.parse(f);
            if (date == null || !f.equals(iso.format(date.getTime()))) continue;
            if (f.startsWith(monthKey)) {
                int d = date.get(Calendar.DAY_OF_MONTH);
                if (marks[d] == 0) marks[d] = marker(event.optString("c"));
            }
            int compared = f.compareTo(todayKey);
            if (count == upcoming.length || compared < 0 || (compared == 0 && !h.isEmpty() && h.compareTo(now) < 0)) continue;
            String time = h.isEmpty() ? "Todo el día" : h;
            String prefix = compared == 0 ? (h.isEmpty() ? "hoy · " : "hoy ")
                : weekday.format(date.getTime()).replace(".", "") + " · ";
            upcoming[count++] = prefix + time + " · " + event.optString("t").replaceAll("\\s+", " ");
        }

        int offset = (first.get(Calendar.DAY_OF_WEEK) + 5) % 7;
        int monthDays = first.getActualMaximum(Calendar.DAY_OF_MONTH);
        for (int i = 0; i < DAYS.length; i++) {
            int d = i - offset + 1, cell = DAYS[i];
            boolean valid = d > 0 && d <= monthDays;
            boolean current = valid && d == today.get(Calendar.DAY_OF_MONTH);
            int mark = valid ? marks[d] : 0;
            String label = valid ? String.valueOf(d) + (mark != 0 ? "•" : "") : "";
            SpannableString text = new SpannableString(label);
            if (current || mark != 0) text.setSpan(new StyleSpan(Typeface.BOLD), 0, text.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            views.setTextViewText(cell, text);
            views.setTextColor(cell, current ? Color.WHITE : mark != 0 ? mark : 0xfffff7f0);
            views.setInt(cell, "setBackgroundColor", current ? 0xff943f68 : Color.TRANSPARENT);
            views.setContentDescription(cell, valid ? d + (current ? ", hoy" : "") + (mark != 0 ? ", con eventos" : "") : "");
        }
        if (count == 0) upcoming[0] = events == null ? "Abre la app para ver el calendario" : "Sin próximos eventos";
        for (int i = 0; i < AGENDA.length; i++) {
            views.setTextViewText(AGENDA[i], upcoming[i]);
            views.setViewVisibility(AGENDA[i], upcoming[i] == null ? View.GONE : View.VISIBLE);
        }

        Intent intent = new Intent(c, MainActivity.class).putExtra("ir", "calendario");
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        views.setOnClickPendingIntent(R.id.calWidgetRoot,
            PendingIntent.getActivity(c, 25, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        manager.updateAppWidget(id, views);
    }
}
