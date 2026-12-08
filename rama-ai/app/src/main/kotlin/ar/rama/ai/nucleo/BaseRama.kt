package ar.rama.ai.nucleo

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

/**
 * Base local única (SQLite del sistema, sin dependencias) para lo que tiene que
 * sobrevivir a la app: tareas en segundo plano, cola de descargas y RAMA LEARNING.
 * Nada de esto sale del teléfono.
 */
class BaseRama private constructor(contexto: Context) : SQLiteOpenHelper(contexto, NOMBRE, null, VERSION) {

    override fun onConfigure(db: SQLiteDatabase) {
        db.enableWriteAheadLogging()
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """CREATE TABLE tareas(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tipo TEXT NOT NULL, titulo TEXT NOT NULL, chat TEXT, modelo TEXT,
                estado TEXT NOT NULL, inicio INTEGER NOT NULL, fin INTEGER,
                progreso REAL NOT NULL DEFAULT -1, detalle TEXT, resultado TEXT, error TEXT,
                cancelable INTEGER NOT NULL DEFAULT 1, proceso TEXT, datos TEXT)"""
        )
        db.execSQL("CREATE INDEX tareas_estado ON tareas(estado)")
        db.execSQL(
            """CREATE TABLE descargas(
                id TEXT PRIMARY KEY, nombre TEXT NOT NULL, url TEXT, fuentes TEXT, archivo TEXT NOT NULL,
                total INTEGER NOT NULL DEFAULT -1, bajados INTEGER NOT NULL DEFAULT 0,
                sha256 TEXT, estado TEXT NOT NULL, error TEXT, solo_wifi INTEGER NOT NULL DEFAULT 0,
                orden INTEGER NOT NULL, creada INTEGER NOT NULL, actualizada INTEGER NOT NULL, tarea INTEGER)"""
        )
        db.execSQL(
            """CREATE TABLE recuerdos(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                texto TEXT NOT NULL, categoria TEXT NOT NULL, fuente TEXT NOT NULL,
                confianza REAL NOT NULL, estado TEXT NOT NULL, huella TEXT NOT NULL UNIQUE,
                vector BLOB, chat TEXT, evidencia TEXT,
                creado INTEGER NOT NULL, actualizado INTEGER NOT NULL, usos INTEGER NOT NULL DEFAULT 0, ultimo_uso INTEGER)"""
        )
        db.execSQL("CREATE INDEX recuerdos_estado ON recuerdos(estado)")
        db.execSQL(
            """CREATE TABLE correcciones(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chat TEXT, pregunta TEXT NOT NULL, respuesta TEXT NOT NULL, correccion TEXT NOT NULL,
                estado TEXT NOT NULL, confianza REAL NOT NULL, verificacion TEXT,
                recuerdo INTEGER, creada INTEGER NOT NULL, revisada INTEGER)"""
        )
        crearConocimiento(db)
    }

    /** Versión 2: conocimiento aprendido de la web para usar sin internet. */
    private fun crearConocimiento(db: SQLiteDatabase) {
        db.execSQL(
            """CREATE TABLE IF NOT EXISTS conocimiento(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tema TEXT NOT NULL, titulo TEXT NOT NULL, url TEXT NOT NULL, texto TEXT NOT NULL,
                vector BLOB, huella TEXT NOT NULL UNIQUE, creado INTEGER NOT NULL, actualizado INTEGER NOT NULL,
                usos INTEGER NOT NULL DEFAULT 0, ultimo_uso INTEGER)"""
        )
        db.execSQL(
            """CREATE TABLE IF NOT EXISTS temas(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tema TEXT NOT NULL UNIQUE, origen TEXT NOT NULL, prioridad INTEGER NOT NULL DEFAULT 1,
                estado TEXT NOT NULL, intentos INTEGER NOT NULL DEFAULT 0, ultimo INTEGER, fragmentos INTEGER NOT NULL DEFAULT 0,
                actual INTEGER NOT NULL DEFAULT 0, creado INTEGER NOT NULL)"""
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, anterior: Int, nueva: Int) {
        if (anterior < 2) crearConocimiento(db)
    }

    companion object {
        const val NOMBRE = "rama.db"
        const val VERSION = 2
        @Volatile private var unica: BaseRama? = null

        @JvmStatic
        fun de(contexto: Context): BaseRama = unica ?: synchronized(this) {
            unica ?: BaseRama(contexto.applicationContext).also { unica = it }
        }
    }
}
