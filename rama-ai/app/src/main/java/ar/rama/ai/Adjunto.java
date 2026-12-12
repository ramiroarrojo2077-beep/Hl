package ar.rama.ai;

import android.graphics.Bitmap;
import java.util.List;
import kotlin.Pair;
import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Adjunto {
    final List<Pair<String, String>> datos;
    final String mime;
    final Bitmap miniatura;
    final String nombre;
    final List<String> pasos;
    final String resumen;
    final long tamanioBytes;
    final String tipo;
    /** Contenido real leído del archivo (texto, transcripción del PDF o lo que RAMA VISIÓN vio en la foto). */
    public volatile String contenido;
    /** Recién adjuntado: la próxima pregunta se refiere a él aunque no lo nombre. */
    public volatile boolean recien = true;
    /** De dónde vino (para volver a mirar la foto en cada pregunta). */
    public volatile android.net.Uri uri;
    /** Cuántos mensajes tenía el chat cuando se mandó (para saber si una pregunta vaga se refiere a él). */
    public volatile int enMensaje;

    public final String component1() {
        return this.nombre;
    }

    public final String component2() {
        return this.tipo;
    }

    public final String component3() {
        return this.mime;
    }

    public final long component4() {
        return this.tamanioBytes;
    }

    public final Bitmap component5() {
        return this.miniatura;
    }

    public final List<Pair<String, String>> component6() {
        return this.datos;
    }

    public final String component7() {
        return this.resumen;
    }

    public final List<String> component8() {
        return this.pasos;
    }

    public final Adjunto copy(String nombre, String tipo, String mime, long tamanioBytes, Bitmap miniatura, List<Pair<String, String>> datos, String resumen, List<String> pasos) {
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        Intrinsics.checkNotNullParameter(tipo, "tipo");
        Intrinsics.checkNotNullParameter(mime, "mime");
        Intrinsics.checkNotNullParameter(datos, "datos");
        Intrinsics.checkNotNullParameter(resumen, "resumen");
        Intrinsics.checkNotNullParameter(pasos, "pasos");
        return new Adjunto(nombre, tipo, mime, tamanioBytes, miniatura, datos, resumen, pasos);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Adjunto)) {
            return false;
        }
        Adjunto adjunto = (Adjunto) other;
        return Intrinsics.areEqual(this.nombre, adjunto.nombre) && Intrinsics.areEqual(this.tipo, adjunto.tipo) && Intrinsics.areEqual(this.mime, adjunto.mime) && this.tamanioBytes == adjunto.tamanioBytes && Intrinsics.areEqual(this.miniatura, adjunto.miniatura) && Intrinsics.areEqual(this.datos, adjunto.datos) && Intrinsics.areEqual(this.resumen, adjunto.resumen) && Intrinsics.areEqual(this.pasos, adjunto.pasos);
    }

    public int hashCode() {
        return (((((((((((((this.nombre.hashCode() * 31) + this.tipo.hashCode()) * 31) + this.mime.hashCode()) * 31) + Long.hashCode(this.tamanioBytes)) * 31) + (this.miniatura == null ? 0 : this.miniatura.hashCode())) * 31) + this.datos.hashCode()) * 31) + this.resumen.hashCode()) * 31) + this.pasos.hashCode();
    }

    public String toString() {
        return "Adjunto(nombre=" + this.nombre + ", tipo=" + this.tipo + ", mime=" + this.mime + ", tamanioBytes=" + this.tamanioBytes + ", miniatura=" + this.miniatura + ", datos=" + this.datos + ", resumen=" + this.resumen + ", pasos=" + this.pasos + ")";
    }

    public Adjunto(String nombre, String tipo, String mime, long tamanioBytes, Bitmap miniatura, List<Pair<String, String>> datos, String resumen, List<String> pasos) {
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        Intrinsics.checkNotNullParameter(tipo, "tipo");
        Intrinsics.checkNotNullParameter(mime, "mime");
        Intrinsics.checkNotNullParameter(datos, "datos");
        Intrinsics.checkNotNullParameter(resumen, "resumen");
        Intrinsics.checkNotNullParameter(pasos, "pasos");
        this.nombre = nombre;
        this.tipo = tipo;
        this.mime = mime;
        this.tamanioBytes = tamanioBytes;
        this.miniatura = miniatura;
        this.datos = datos;
        this.resumen = resumen;
        this.pasos = pasos;
    }

    public final String getNombre() {
        return this.nombre;
    }

    public final String getTipo() {
        return this.tipo;
    }

    public final String getMime() {
        return this.mime;
    }

    public final long getTamanioBytes() {
        return this.tamanioBytes;
    }

    public final Bitmap getMiniatura() {
        return this.miniatura;
    }

    public final List<Pair<String, String>> getDatos() {
        return this.datos;
    }

    public final String getResumen() {
        return this.resumen;
    }

    public final List<String> getPasos() {
        return this.pasos;
    }
}
