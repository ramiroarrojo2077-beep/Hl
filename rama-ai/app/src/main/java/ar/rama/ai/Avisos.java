package ar.rama.ai;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.os.Build;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.Regex;
import kotlin.text.StringsKt;
import kotlin.text.Typography;
public final class Avisos {
    static final String CANAL_LISTA = "respuestas";
    static final String CANAL_PROGRESO = "respondiendo";
    public static final int ID_LISTA = 8;
    public static final int ID_PROGRESO = 7;
    public static final Avisos INSTANCE = new Avisos();

    Avisos() {
    }

    final NotificationManager gestor(Context contexto) {
        Object systemService = contexto.getSystemService("notification");
        if (systemService instanceof NotificationManager) {
            return (NotificationManager) systemService;
        }
        return null;
    }

    public final void crearCanales(Context contexto) {
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        NotificationManager notificationManagerGestor = gestor(contexto);
        if (notificationManagerGestor == null) {
            return;
        }
        try {
            NotificationChannel notificationChannel = new NotificationChannel(CANAL_PROGRESO, "Respondiendo", 2);
            notificationChannel.setDescription("Se muestra mientras Rama escribe una respuesta con la app cerrada.");
            notificationChannel.setShowBadge(false);
            notificationManagerGestor.createNotificationChannel(notificationChannel);
            NotificationChannel notificationChannel2 = new NotificationChannel(CANAL_LISTA, "Respuestas listas", 3);
            notificationChannel2.setDescription("Avisa cuando Rama terminó de responder y no estabas en la app.");
            notificationManagerGestor.createNotificationChannel(notificationChannel2);
        } catch (Exception unused) {
        }
    }

    public final boolean permitidas(Context contexto) {
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        return Build.VERSION.SDK_INT < 33 || contexto.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == 0;
    }

    final int icono(Context contexto) {
        int identifier = contexto.getResources().getIdentifier("ic_notificacion", "drawable", contexto.getPackageName());
        return identifier != 0 ? identifier : contexto.getApplicationInfo().icon;
    }

    final PendingIntent abrirApp(Context contexto) {
        PendingIntent activity = PendingIntent.getActivity(contexto, 0, new Intent(contexto, (Class<?>) MainActivity.class).addFlags(536870912), 201326592);
        Intrinsics.checkNotNullExpressionValue(activity, "getActivity(...)");
        return activity;
    }

    public final Notification progreso(Context contexto, String pregunta, String etapa) {
        String str;
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        Intrinsics.checkNotNullParameter(pregunta, "pregunta");
        Intrinsics.checkNotNullParameter(etapa, "etapa");
        crearCanales(contexto);
        PendingIntent service = PendingIntent.getService(contexto, 1, new Intent(contexto, (Class<?>) ServicioRama.class).setAction(ServicioRama.ACCION_DETENER), 201326592);
        Notification.Builder color = new Notification.Builder(contexto, CANAL_PROGRESO).setSmallIcon(icono(contexto)).setColor(Colores.ACENTO);
        if (StringsKt.isBlank(pregunta)) {
            str = "Rama está respondiendo";
        } else {
            str = "Respondiendo: " + recortar(pregunta, 60);
        }
        Notification notificationBuild = color.setContentTitle(str).setContentText(etapa).setProgress(0, 0, true).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).setCategory("progress").setContentIntent(abrirApp(contexto)).addAction(new Notification.Action.Builder((Icon) null, "Detener", service).build()).build();
        Intrinsics.checkNotNullExpressionValue(notificationBuild, "build(...)");
        return notificationBuild;
    }

    public final void actualizar(Context contexto, String pregunta, String etapa) {
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        Intrinsics.checkNotNullParameter(pregunta, "pregunta");
        Intrinsics.checkNotNullParameter(etapa, "etapa");
        if (ServicioRama.INSTANCE.getEnMarcha() && permitidas(contexto)) {
            try {
                NotificationManager notificationManagerGestor = gestor(contexto);
                if (notificationManagerGestor != null) {
                    notificationManagerGestor.notify(7, progreso(contexto, pregunta, etapa));
                }
            } catch (Exception unused) {
            }
        }
    }

    public final void lista(Context contexto, String pregunta, String respuesta) {
        String str;
        String str2;
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        Intrinsics.checkNotNullParameter(pregunta, "pregunta");
        Intrinsics.checkNotNullParameter(respuesta, "respuesta");
        if (permitidas(contexto)) {
            crearCanales(contexto);
            String strTextoPlano = textoPlano(respuesta);
            if (strTextoPlano.length() <= 400) {
                str = strTextoPlano;
            } else {
                str = StringsKt.trimEnd((CharSequence) StringsKt.take(strTextoPlano, 399)).toString() + Typography.ellipsis;
            }
            Notification.Builder color = new Notification.Builder(contexto, CANAL_LISTA).setSmallIcon(icono(contexto)).setColor(Colores.ACENTO);
            if (StringsKt.isBlank(pregunta)) {
                str2 = "Rama respondió";
            } else {
                str2 = "Rama respondió: " + recortar(pregunta, 50);
            }
            Notification notificationBuild = color.setContentTitle(str2).setContentText(recortar(strTextoPlano, 120)).setStyle(new Notification.BigTextStyle().bigText(str)).setAutoCancel(true).setCategory("msg").setContentIntent(abrirApp(contexto)).build();
            Intrinsics.checkNotNullExpressionValue(notificationBuild, "build(...)");
            try {
                NotificationManager notificationManagerGestor = gestor(contexto);
                if (notificationManagerGestor != null) {
                    notificationManagerGestor.notify(8, notificationBuild);
                }
            } catch (Exception unused) {
            }
        }
    }

    public final void limpiarLista(Context contexto) {
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        try {
            NotificationManager notificationManagerGestor = gestor(contexto);
            if (notificationManagerGestor != null) {
                notificationManagerGestor.cancel(8);
            }
        } catch (Exception unused) {
        }
    }

    public final String textoPlano(String markdown) {
        Intrinsics.checkNotNullParameter(markdown, "markdown");
        return StringsKt.trim((CharSequence) new Regex("\\n{3,}").replace(new Regex(" +([.,;:!?])").replace(new Regex("[ \\t]+").replace(new Regex("\\*([^*\\n]+)\\*").replace(new Regex("\\*\\*|__|`|~~").replace(new Regex("(?m)^[ \\t]*[-*•][ \\t]+").replace(new Regex("(?m)^[ \\t]{0,3}#{1,6}[ \\t]*").replace(new Regex("\\[([^\\]]+)]\\([^)]+\\)").replace(new Regex("\\[(\\d+)]").replace(new Regex("```[a-zA-Z0-9]*\\n?").replace(markdown, ""), ""), "$1"), ""), "· "), ""), "$1"), " "), "$1"), "\n\n")).toString();
    }

    public final String recortar(String texto, int maximo) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        String string = StringsKt.trim((CharSequence) new Regex("\\s+").replace(texto, " ")).toString();
        if (string.length() <= maximo) {
            return string;
        }
        return StringsKt.trimEnd((CharSequence) StringsKt.take(string, maximo - 1)).toString() + Typography.ellipsis;
    }
}
