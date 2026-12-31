package ar.mirador.vr;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Size;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Videos y fotos del teléfono, para el cine. */
final class Medios {
    private static final int MAXIMO = 300;
    private final ContentResolver contenido;

    Medios(Context contexto) {
        contenido = contexto.getContentResolver();
    }

    private static Uri coleccion(boolean video) {
        return video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
    }

    String lista(boolean video) throws JSONException {
        JSONArray salida = new JSONArray();
        String[] columnas = video
                ? new String[] {"_id", "_display_name", "width", "height", "duration"}
                : new String[] {"_id", "_display_name", "width", "height"};
        try (Cursor c = contenido.query(coleccion(video), columnas, null, null, "date_added DESC")) {
            while (c != null && c.moveToNext() && salida.length() < MAXIMO) {
                salida.put(new JSONObject().put("id", c.getLong(0)).put("nombre", c.getString(1) == null ? "" : c.getString(1))
                        .put("ancho", c.getInt(2)).put("alto", c.getInt(3)).put("segundos", video ? c.getLong(4) / 1000 : 0));
            }
        } catch (SecurityException sinPermiso) {
            return "[]";
        }
        return salida.toString();
    }

    ServidorLocal.Respuesta archivo(boolean video, long id) throws IOException {
        Uri uri = ContentUris.withAppendedId(coleccion(video), id);
        String tipo = contenido.getType(uri);
        long largo;
        try (AssetFileDescriptor f = abrir(uri)) {
            largo = f.getLength();
        }
        if (largo < 0) throw new IOException("Tamaño desconocido");
        return new ServidorLocal.Respuesta(200, tipo == null ? (video ? "video/mp4" : "image/jpeg") : tipo, largo, desde -> {
            FileInputStream flujo = abrir(uri).createInputStream();
            long falta = desde;
            while (falta > 0) {
                long n = flujo.skip(falta);
                if (n <= 0) throw new IOException("No se pudo adelantar");
                falta -= n;
            }
            return flujo;
        });
    }

    private AssetFileDescriptor abrir(Uri uri) throws FileNotFoundException {
        AssetFileDescriptor f = contenido.openAssetFileDescriptor(uri, "r");
        if (f == null) throw new FileNotFoundException(uri.toString());
        return f;
    }

    @SuppressWarnings("deprecation")
    ServidorLocal.Respuesta miniatura(boolean video, long id) throws IOException {
        Bitmap mapa;
        if (Build.VERSION.SDK_INT >= 29) {
            mapa = contenido.loadThumbnail(ContentUris.withAppendedId(coleccion(video), id), new Size(320, 200), null);
        } else if (video) {
            mapa = MediaStore.Video.Thumbnails.getThumbnail(contenido, id, MediaStore.Video.Thumbnails.MINI_KIND, null);
        } else {
            mapa = MediaStore.Images.Thumbnails.getThumbnail(contenido, id, MediaStore.Images.Thumbnails.MINI_KIND, null);
        }
        if (mapa == null) return null;
        ByteArrayOutputStream salida = new ByteArrayOutputStream(32 << 10);
        mapa.compress(Bitmap.CompressFormat.JPEG, 80, salida);
        mapa.recycle();
        return ServidorLocal.Respuesta.bytes("image/jpeg", salida.toByteArray());
    }
}
