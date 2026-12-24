#!/bin/bash
# Prueba la app en un emulador y guarda lo que pase (para encontrar errores).
set -x
OUT=/tmp/out; mkdir -p $OUT
APP1=com.jon.nuestrolugar; APP2=com.jon.nuestrolugar.jon
FALLAS=""
falla(){ echo "FALLA: $1"; FALLAS="$FALLAS$1"$'\n'; }
viva(){ [ -n "$(adb shell pidof "$1" 2>/dev/null | tr -d '\r ')" ]; }
sin_dialogos_actualizador(){
  if grep -Eq 'text="(Hay una versión nueva|Permiso para actualizar|Actualizando)( (💗|&#128151;|&#x1[fF]497;)|…|\.\.\.)?"[^>]*class="android\.widget\.' "$1"; then
    falla "aparecio un dialogo nativo viejo del actualizador"
  fi
}
tap_res(){ # toca el centro del elemento con ese texto/clase
  adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull /sdcard/u.xml $OUT/u.xml >/dev/null 2>&1
  b=$(grep -o "$1[^>]*bounds=\"\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]\"" $OUT/u.xml | head -1 | grep -o '\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]' | sed 's/\]\[/ /; s/[][]//g' | tr ',' ' ')
  set -- $b; [ -n "$1" ] && adb shell input tap $(( ($1+$3)/2 )) $(( ($2+$4)/2 ))
}
adb install -r nuestro-lugar.apk > $OUT/install.txt 2>&1
grep -q Success $OUT/install.txt || falla "no se instalo $APP1"
adb shell pm grant com.jon.nuestrolugar android.permission.POST_NOTIFICATIONS
adb logcat -c
adb shell am start -W -n com.jon.nuestrolugar/.MainActivity > $OUT/start.txt 2>&1
grep -qE "Error|Exception" $OUT/start.txt && falla "no abrio $APP1"
sleep 8
viva $APP1 || falla "$APP1 no esta corriendo tras abrir"
adb exec-out screencap -p > $OUT/1-pegar-link.png
tap_res 'text="Soy Jon"'
sin_dialogos_actualizador "$OUT/u.xml"
sleep 1
tap_res 'class="android.widget.EditText"'
sleep 1
adb shell input text "https://jonatan-montiel.github.io/nuestro-lugar/#k=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
sleep 1
adb shell input keyevent 66
sleep 15
viva $APP1 || falla "$APP1 murio tras cargar la pagina"
adb exec-out screencap -p > $OUT/2-pagina.png
sleep 5
adb exec-out screencap -p > $OUT/3-pagina-borde.png
adb shell dumpsys window windows | grep -E "mCurrentFocus|statusBar|Window #" | head -20 > $OUT/ventana.txt 2>&1
if adb shell uiautomator dump /sdcard/u2.xml >/dev/null 2>&1 && adb pull /sdcard/u2.xml "$OUT/u2.xml" >/dev/null 2>&1; then
  sin_dialogos_actualizador "$OUT/u2.xml"
else
  falla "no se pudo obtener la jerarquia para revisar los dialogos del actualizador"
fi
# teclear el código del candado de prueba no aplica (clave falsa): solo vemos que cargue la página
adb shell input keyevent 4
sleep 2
adb shell pidof com.jon.nuestrolugar > $OUT/pid.txt 2>&1 || echo "NO CORRE" > $OUT/pid.txt
adb shell dumpsys jobscheduler com.jon.nuestrolugar | head -40 > $OUT/jobs.txt 2>&1
# Segunda app (Jon): instalar, abrir (por launcher, sin depender del nombre de la actividad) y ver que siga viva
adb install -r nuestro-lugar-jon.apk > $OUT/install-jon.txt 2>&1
grep -q Success $OUT/install-jon.txt || falla "no se instalo $APP2"
adb shell pm grant $APP2 android.permission.POST_NOTIFICATIONS 2>/dev/null
adb shell monkey -p $APP2 -c android.intent.category.LAUNCHER 1 > $OUT/start-jon.txt 2>&1
sleep 10
viva $APP2 || falla "$APP2 no esta corriendo tras abrir"
if ! adb shell dumpsys appwidget > "$OUT/widgets.txt"; then
  falla "no se pudo consultar appwidget"
else
  for a in $APP1 $APP2; do
    for w in AsistenteWidget AsistenteBarra; do
      grep -Fq "$a/com.jon.nuestrolugar.$w" "$OUT/widgets.txt" || grep -Fq "$a/.$w" "$OUT/widgets.txt" || falla "falta el widget $w en $a"
    done
  done
fi
# Abrir como lo hace el widget no debe cerrar la app
adb shell am start -W -n $APP1/com.jon.nuestrolugar.MainActivity -a asistente --es ir asistente > $OUT/widget-abre.txt 2>&1
sleep 3
viva $APP1 || falla "$APP1 murio al abrir desde el widget"
adb exec-out screencap -p > $OUT/4-app-jon.png
# Aviso de «Mi día»: normal si el celular se está usando y a pantalla completa si está bloqueado
adb root > /dev/null 2>&1; sleep 3; adb wait-for-device
# El widget abre el asistente flotante, que no está exportado (por eso va después de adb root). La llave falsa desvinculó la app: aquí se simula que está vinculada.
adb shell input keyevent 3; sleep 2
adb shell am force-stop $APP1
adb shell "cd /data/data/$APP1/shared_prefs && sed 's/name=\"linked\" value=\"false\"/name=\"linked\" value=\"true\"/' nl.xml > /data/local/tmp/nl.xml && cat /data/local/tmp/nl.xml > nl.xml && rm /data/local/tmp/nl.xml && grep -q 'linked. value=.true' nl.xml" || falla "no se pudo simular la app vinculada"
adb shell pm grant $APP1 android.permission.RECORD_AUDIO
adb shell am start -n $APP1/com.jon.nuestrolugar.AsistenteActivity > $OUT/flotante.txt 2>&1
grep -qE "Error|Exception" $OUT/flotante.txt && falla "no abrio el asistente flotante"
sleep 5
adb exec-out screencap -p > $OUT/5-flotante.png
# Solo informa: la accesibilidad del WebView no siempre responde en el emulador
adb shell uiautomator dump /sdcard/u5.xml >/dev/null 2>&1; adb pull /sdcard/u5.xml $OUT/u5.xml >/dev/null 2>&1
echo "VOZ EN PANTALLA: $(grep -cE 'Cancelar|Te escucho' $OUT/u5.xml)"
adb logcat -d | grep -qE "Displayed $APP1/(com.jon.nuestrolugar)?.AsistenteActivity" || falla "no se dibujo el asistente flotante"
viva $APP1 || falla "$APP1 murio con el asistente flotante"
# Sin sesión personal la app no guarda avisos retrasados: aquí se simula que ya está abierta (cat conserva el dueño del archivo)
adb shell am force-stop $APP1
adb shell "cd /data/data/$APP1/shared_prefs && sed 's/name=\"ses-falta\" value=\"true\"/name=\"ses-falta\" value=\"false\"/' nl.xml > /data/local/tmp/nl.xml && cat /data/local/tmp/nl.xml > nl.xml && rm /data/local/tmp/nl.xml && grep -q 'ses-falta. value=.false' nl.xml" || falla "no se pudo simular la sesion"
adb shell am start -W -n $APP1/com.jon.nuestrolugar.MainActivity > /dev/null 2>&1; sleep 4
avisar(){ adb shell am broadcast -n $APP1/com.jon.nuestrolugar.Reminder -a com.jon.nuestrolugar.EJEMPLO > $OUT/aviso.txt 2>&1; }
ver(){ adb shell uiautomator dump /sdcard/$1 >/dev/null 2>&1; adb pull /sdcard/$1 $OUT/$1 >/dev/null 2>&1; }
avisar; sleep 2
adb shell cmd statusbar expand-notifications; sleep 3
ver u3.xml
grep -q 'llegan los avisos de' $OUT/u3.xml || falla "no se vio el aviso de Mi dia"
adb shell cmd statusbar collapse
adb shell input keyevent 223; sleep 3
avisar; sleep 5
ver u4.xml
for t in aviso_hora aviso_texto aviso_apagar aviso_campana aviso_abrir; do
  grep -q "resource-id=\"$APP1:id/$t\"" $OUT/u4.xml || falla "el aviso a pantalla completa no mostro $t"
done
# Arrastrar la campana: a medio camino no pasa nada, abajo lo retrasa y arriba lo apaga
abierto(){ adb shell dumpsys activity activities | grep -q "ResumedActivity.*AvisoActivity"; }
arrastra(){ # puntos (dp) que se mueve la campana
  set -- "$1" $(grep -o "resource-id=\"$APP1:id/aviso_campana\"[^>]*bounds=\"[^\"]*" $OUT/u4.xml | grep -o '\[.*' | tr -c '0-9\n' ' ')
  d=$(adb shell wm density | tail -1 | tr -dc 0-9); x=$(( ($2+$4)/2 )); y=$(( ($3+$5)/2 ))
  adb shell input swipe $x $y $x $(( y + $1*d/160 )) 700; sleep 2
}
adb shell dumpsys notification --noredact | grep -q "raw/calma" || falla "el aviso de Mi dia no lleva su sonido"
arrastra -35; abierto || falla "el aviso se cerro con un arrastre a medias"
arrastra 100; abierto && falla "el aviso no se cerro al retrasarlo"
adb shell dumpsys alarm | grep -q "nuestrolugar.RECORDATORIO" || falla "el aviso retrasado no quedo programado"
adb shell input keyevent 223; sleep 3
avisar; sleep 5
abierto || falla "el segundo aviso no aparecio"
arrastra -130; abierto && falla "el aviso no se apago"
adb shell input keyevent 224; adb shell input keyevent 82
# Fuerza una vuelta del job (revisa avisos y el actualizador). En el emulador el actualizador solo registra: no descarga ni instala.
timeout 30 adb shell cmd jobscheduler run -f $APP1 1203 > $OUT/job-run.txt 2>&1 || true
sleep 8
viva $APP1 || falla "$APP1 murio tras la vuelta del job"
adb logcat -d > $OUT/logcat-todo.txt
grep "NLUpd" $OUT/logcat-todo.txt > $OUT/updater.txt
# durante la prueba nadie debe intentar instalar una actualizacion
grep -qE "NLUpd.*(commit de la sesi|instalando v|descargado y verificado)" $OUT/logcat-todo.txt && falla "el actualizador intento instalar durante la prueba (ver updater.txt)"
# errores.txt: solo lo de nuestros paquetes (es lo unico que se sube como resumen)
{ grep -A12 "FATAL EXCEPTION" $OUT/logcat-todo.txt | grep -E "FATAL|Process: com\.jon\.nuestrolugar|^.*at com\.jon\."; grep -E "nuestrolugar|NLUpd" $OUT/logcat-todo.txt | grep -v "WindowManager"; } | head -200 > $OUT/errores.txt
# un FATAL EXCEPTION cuenta solo si el proceso es de nuestros paquetes
if grep -A6 "FATAL EXCEPTION" $OUT/logcat-todo.txt | grep -qE "Process: com\.jon\.nuestrolugar(\.jon)?,"; then
  falla "FATAL EXCEPTION en com.jon.nuestrolugar* (ver errores.txt)"
fi
if [ -n "$FALLAS" ]; then
  { echo FAIL; printf %s "$FALLAS"; } > $OUT/resultado.txt
  cat $OUT/resultado.txt
  exit 1
fi
echo PASS > $OUT/resultado.txt
exit 0
