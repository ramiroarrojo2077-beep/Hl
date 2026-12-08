package ar.rama.ai;

import android.app.Notification;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import kotlin.Unit;
import kotlin.jvm.functions.Function0;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
public final class ServicioRama extends Service {
    public static final String ACCION_DETENER = "ar.rama.ai.DETENER";

    /* renamed from: Companion, reason: from kotlin metadata */
    public static final Companion INSTANCE = new Companion(null);
    static final String EXTRA_ETAPA = "etapa";
    static final String EXTRA_PREGUNTA = "pregunta";
    static final long TOPE_DESPIERTO = 1200000;
    static volatile Function0<Unit> alDetener;
    static volatile boolean enMarcha;
    static boolean iniciado;
    PowerManager.WakeLock despierto;

    @Override // android.app.Service
    public IBinder onBind(Intent intencion) {
        return null;
    }

    @Override // android.app.Service
    public int onStartCommand(Intent intencion, int flags, int idInicio) {
        String stringExtra;
        String stringExtra2;
        PowerManager.WakeLock wakeLock = null;
        if (Intrinsics.areEqual(intencion != null ? intencion.getAction() : null, ACCION_DETENER)) {
            // Detener desde la notificación funciona aunque la pantalla no exista.
            ar.rama.ai.nucleo.Respuestas.cancelarTodas();
            Function0<Unit> function0 = alDetener;
            if (function0 != null) {
                function0.invoke();
            }
            if (!enMarcha) {
                stopSelf(idInicio);
            }
            return 2;
        }
        if (intencion == null) {
            // Reinicio del sistema (START_STICKY) después de que Android mató el proceso:
            // al iniciar el núcleo se retoman las respuestas interrumpidas.
            ar.rama.ai.nucleo.Nucleo.iniciar(this);
            if (!ar.rama.ai.nucleo.Respuestas.hayActivas()) {
                stopSelf(idInicio);
                return 2;
            }
            enMarcha = true;
        }
        Avisos avisos = Avisos.INSTANCE;
        ServicioRama servicioRama = this;
        if (intencion == null || (stringExtra = intencion.getStringExtra(EXTRA_PREGUNTA)) == null) {
            stringExtra = "";
        }
        if (intencion == null || (stringExtra2 = intencion.getStringExtra(EXTRA_ETAPA)) == null) {
            stringExtra2 = "Pensando…";
        }
        Notification notificationProgreso = avisos.progreso(servicioRama, stringExtra, stringExtra2);
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(7, notificationProgreso, 1073741824);
            } else {
                startForeground(7, notificationProgreso);
            }
            iniciado = true;
            if (!enMarcha) {
                stopSelf();
                return 2;
            }
            if (this.despierto == null) {
                try {
                    Object systemService = getSystemService("power");
                    Intrinsics.checkNotNull(systemService, "null cannot be cast to non-null type android.os.PowerManager");
                    PowerManager.WakeLock wakeLockNewWakeLock = ((PowerManager) systemService).newWakeLock(1, "rama:respuesta");
                    wakeLockNewWakeLock.setReferenceCounted(false);
                    wakeLockNewWakeLock.acquire(TOPE_DESPIERTO);
                    wakeLock = wakeLockNewWakeLock;
                } catch (Exception unused) {
                }
                this.despierto = wakeLock;
            }
            // START_STICKY: si Android mata el proceso a mitad de una respuesta, vuelve a crear el servicio.
            return 1;
        } catch (Exception unused2) {
            stopSelf();
            return 2;
        }
    }

    /**
     * La app se cerró desde Recientes. El servicio sigue (stopWithTask=false) y la
     * respuesta continúa; se vuelve a afirmar el primer plano y la guardia de
     * JobScheduler por si el fabricante igual mata el proceso.
     */
    @Override // android.app.Service
    public void onTaskRemoved(Intent rootIntent) {
        super.onTaskRemoved(rootIntent);
        if (enMarcha && ar.rama.ai.nucleo.Respuestas.hayActivas()) {
            try {
                Notification n = Avisos.INSTANCE.progreso(this, "", "Sigue respondiendo con la app cerrada…");
                if (Build.VERSION.SDK_INT >= 34) {
                    startForeground(7, n, 1073741824);
                } else {
                    startForeground(7, n);
                }
            } catch (Exception unused) {
            }
            ar.rama.ai.nucleo.TrabajoRespuestas.programar(this);
        }
    }

    @Override // android.app.Service
    public void onDestroy() {
        try {
            PowerManager.WakeLock wakeLock = this.despierto;
            if (wakeLock != null) {
                if (!wakeLock.isHeld()) {
                    wakeLock = null;
                }
                if (wakeLock != null) {
                    wakeLock.release();
                }
            }
        } catch (Exception unused) {
        }
        this.despierto = null;
        iniciado = false;
        stopForeground(1);
        super.onDestroy();
    }
    public static final class Companion {
        public /* synthetic */ Companion(DefaultConstructorMarker defaultConstructorMarker) {
            this();
        }

        Companion() {
        }

        public final Function0<Unit> getAlDetener() {
            return ServicioRama.alDetener;
        }

        public final void setAlDetener(Function0<Unit> function0) {
            ServicioRama.alDetener = function0;
        }

        public final boolean getEnMarcha() {
            return ServicioRama.enMarcha;
        }

        public final void empezar(Context contexto, String pregunta) {
            Intrinsics.checkNotNullParameter(contexto, "contexto");
            Intrinsics.checkNotNullParameter(pregunta, "pregunta");
            ServicioRama.enMarcha = true;
            try {
                contexto.startForegroundService(new Intent(contexto, (Class<?>) ServicioRama.class).putExtra(ServicioRama.EXTRA_PREGUNTA, pregunta).putExtra(ServicioRama.EXTRA_ETAPA, "Pensando…"));
            } catch (Exception unused) {
                ServicioRama.enMarcha = false;
            }
        }

        /** Actualiza la etapa en la notificación del servicio (también con la app abierta). */
        public final void etapa(Context contexto, String pregunta, String etapa) {
            if (ServicioRama.enMarcha) {
                Avisos.INSTANCE.actualizar(contexto, pregunta, etapa);
            }
        }

        public final void terminar(Context contexto) {
            Intrinsics.checkNotNullParameter(contexto, "contexto");
            if (getEnMarcha()) {
                ServicioRama.enMarcha = false;
                if (ServicioRama.iniciado) {
                    try {
                        contexto.stopService(new Intent(contexto, (Class<?>) ServicioRama.class));
                    } catch (Exception unused) {
                    }
                }
            }
        }
    }
}
