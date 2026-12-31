package ar.mirador.vr;

import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import javax.imageio.ImageIO;

/** Corre el mismo ServidorLocal de la app en una PC, con un teléfono de mentira detrás. */
public final class ServidorPrueba {
    private static final List<String> registro = Collections.synchronizedList(new ArrayList<>());
    private static final Object candado = new Object();
    private static String url = "";
    private static String texto = "";
    private static String ajustes = "{}";
    private static boolean campo;
    private static long numero = 1;

    public static void main(String[] args) throws Exception {
        Path web = Path.of(args[0]).toRealPath();
        Path medios = Path.of(args[1]);
        ServidorLocal s = new ServidorLocal("clave-de-prueba", p -> atender(p, web, medios));
        s.iniciar();
        System.out.println(s.raiz());
        Thread.currentThread().join();
    }

    private static ServidorLocal.Respuesta atender(ServidorLocal.Pedido p, Path web, Path medios) throws Exception {
        if (!p.ruta.startsWith("api/")) {
            Path f = web.resolve(p.ruta).normalize();
            if (!f.startsWith(web) || !Files.isRegularFile(f)) return null;
            String n = f.toString();
            String tipo = n.endsWith(".html") ? "text/html; charset=utf-8" : n.endsWith(".js") ? "text/javascript; charset=utf-8" : n.endsWith(".css") ? "text/css"
                    : n.endsWith(".wasm") ? "application/wasm" : n.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
            return ServidorLocal.Respuesta.bytes(tipo, Files.readAllBytes(f));
        }
        String ruta = p.ruta.substring(4);
        if (ruta.startsWith("nav/") && !ruta.equals("nav/cuadro") && !ruta.equals("nav/estado")) registro.add(ruta + " " + p.parametros);
        switch (ruta) {
            case "registro":
                return ServidorLocal.Respuesta.json(String.join("\n", registro));
            case "sistema":
                return ServidorLocal.Respuesta.json("{\"anchoMm\":148,\"altoMm\":67,\"camara\":true,\"microfono\":true,\"galeria\":true,\"voz\":true,\"bateria\":83}");
            case "ajustes":
                if ("POST".equals(p.metodo)) ajustes = new String(p.cuerpo, StandardCharsets.UTF_8);
                return ServidorLocal.Respuesta.json(ajustes);
            case "voz":
                Thread.sleep(400);
                return ServidorLocal.Respuesta.json("{\"texto\":\"cómo hacer un buen mate\"}");
            case "medios/lista":
                return ServidorLocal.Respuesta.json("foto".equals(p.texto("tipo", "")) ? "[]"
                        : "[{\"id\":1,\"nombre\":\"vacaciones.webm\",\"ancho\":640,\"alto\":360,\"segundos\":8},{\"id\":2,\"nombre\":\"buceo_360.webm\",\"ancho\":1024,\"alto\":512,\"segundos\":8},{\"id\":3,\"nombre\":\"tren_sbs.webm\",\"ancho\":1280,\"alto\":360,\"segundos\":8},{\"id\":4,\"nombre\":\"playa_180.webm\",\"ancho\":1024,\"alto\":512,\"segundos\":8}]");
            case "medios/archivo": {
                File f = medios.resolve((int) p.numero("id", 0) + ".webm").toFile();
                return new ServidorLocal.Respuesta(200, "video/webm", f.length(), desde -> {
                    FileInputStream e = new FileInputStream(f);
                    if (e.skip(desde) != desde) throw new IOException();
                    return e;
                });
            }
            case "medios/mini":
                return ServidorLocal.Respuesta.bytes("image/jpeg", dibujo("Miniatura " + p.texto("id", ""), 320, 200));
            case "nav/cuadro": {
                long visto = (long) p.numero("visto", 0);
                synchronized (candado) {
                    if (numero == visto) candado.wait(1500);
                    if (numero == visto) return ServidorLocal.Respuesta.vacia();
                    return ServidorLocal.Respuesta.bytes("image/jpeg", dibujo(url + "\n" + texto, 1120, 700)).con("X-Cuadro", Long.toString(numero));
                }
            }
            case "nav/estado":
                return ServidorLocal.Respuesta.json("{\"url\":\"" + url + "\",\"titulo\":\"Prueba\",\"progreso\":100,\"atras\":" + !url.isEmpty() + ",\"adelante\":false,\"campo\":" + campo + ",\"error\":\"\",\"planB\":false}");
            case "nav/ir":
                url = p.texto("url", "");
                campo = false;
                break;
            case "nav/toque":
                if (p.numero("fase", 0) == 2) campo = p.numero("y", 1) < 0.4;
                break;
            case "nav/texto":
                texto += p.texto("t", "");
                break;
            default:
                if (!ruta.startsWith("nav/")) return null;
        }
        synchronized (candado) {
            numero++;
            candado.notifyAll();
        }
        return ServidorLocal.Respuesta.vacia();
    }

    private static byte[] dibujo(String t, int w, int h) throws IOException {
        BufferedImage i = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = i.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, w, h);
        g.setColor(new Color(0x1a73e8));
        g.fillRect(0, 0, w, h / 8);
        g.setColor(Color.DARK_GRAY);
        g.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 34));
        int y = h / 4;
        for (String l : t.split("\n")) g.drawString(l, 40, y += 50);
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        ImageIO.write(i, "jpg", o);
        return o.toByteArray();
    }
}
