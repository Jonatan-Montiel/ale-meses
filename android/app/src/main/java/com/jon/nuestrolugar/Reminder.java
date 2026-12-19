package com.jon.nuestrolugar;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Conserva el destino de la alarma de racha para cancelar las que dejó una versión anterior. */
public class Reminder extends BroadcastReceiver {
    static void cancelLegacyAlarm(Context c) {
        PendingIntent pi = PendingIntent.getBroadcast(c, 9, new Intent(c, Reminder.class),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_NO_CREATE);
        if (pi == null) return;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am != null) am.cancel(pi);
        pi.cancel();
    }

    @Override
    public void onReceive(Context c, Intent i) {
        cancelLegacyAlarm(c);
    }
}
