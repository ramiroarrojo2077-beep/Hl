package ar.mirador.vr;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Servidor HTTP mínimo que solo escucha dentro del teléfono (127.0.0.1). El motor VR se carga desde acá,
 * y por acá le pide cosas a Android: cuadros del navegador, videos, voz, ajustes.
 *
 * Todas las rutas cuelgan de una clave al azar: sin ella, otra app o una página web recibe 404.
 * No usa nada de Android, así se puede probar en una PC.
 */
public final class ServidorLocal {

    public interface Manejador {
        Respuesta atender(Pedido pedido) throws Exception;
    }

    /** Contenido que se puede abrir desde cualquier posición (para adelantar videos). */
    public interface Fuente {
        InputStream abrir(long desde) throws IOException;
    }

    public static final class Pedido {
        public String metodo;
        public String ruta;
        public final Map<String, String> parametros = new HashMap<>();
        final Map<String, String> cabeceras = new HashMap<>();
        public byte[] cuerpo = new byte[0];

        public String texto(String nombre, String porDefecto) {
            String v = parametros.get(nombre);
            return v == null ? porDefecto : v;
        }

        public double numero(String nombre, double porDefecto) {
            try {
                double v = Double.parseDouble(parametros.get(nombre));
                return Double.isNaN(v) || Double.isInfinite(v) ? porDefecto : v;
            } catch (RuntimeException e) {
                return porDefecto;
            }
        }
    }

    public static final class Respuesta {
        final int estado;
        final String tipo;
        final long largo;
        final Fuente fuente;
        final Map<String, String> extra = new LinkedHashMap<>();

        public Respuesta(int estado, String tipo, long largo, Fuente fuente) {
            this.estado = estado;
            this.tipo = tipo;
            this.largo = largo;
            this.fuente = fuente;
        }

        public static Respuesta bytes(String tipo, final byte[] datos) {
            return new Respuesta(200, tipo, datos.length, desde -> new ByteArrayInputStream(datos, (int) desde, datos.length - (int) desde));
        }

        public static Respuesta json(String texto) {
            return bytes("application/json; charset=utf-8", texto.getBytes(StandardCharsets.UTF_8));
        }

        public static Respuesta vacia() {
            return new Respuesta(204, null, 0, null);
        }

        public static Respuesta error(int estado, String mensaje) {
            byte[] datos = mensaje.getBytes(StandardCharsets.UTF_8);
            return new Respuesta(estado, "text/plain; charset=utf-8", datos.length, desde -> new ByteArrayInputStream(datos, (int) desde, datos.length - (int) desde));
        }

        public Respuesta con(String nombre, String valor) {
            extra.put(nombre, valor);
            return this;
        }
    }

    // La página del visor no puede hablar con nadie de afuera: lo que ve la cámara no sale del teléfono.
    static final String CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' blob: data:; "
            + "media-src 'self' blob:; connect-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";
    private static final int MAX_CUERPO = 1 << 20;
    private static final int MAX_CABECERAS = 64 << 10;
    private static final int[] PUERTOS = {28417, 28418, 28419, 0};

    private final String clave;
    private final Manejador manejador;
    private final ExecutorService hilos = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "mirador-http");
        t.setDaemon(true);
        return t;
    });
    private final Set<Socket> abiertos = ConcurrentHashMap.newKeySet();
    private ServerSocket socket;

    public ServidorLocal(String clave, Manejador manejador) {
        this.clave = clave;
        this.manejador = manejador;
    }

    public void iniciar() throws IOException {
        IOException ultimo = null;
        for (int puerto : PUERTOS) {
            ServerSocket s = new ServerSocket();
            try {
                s.setReuseAddress(true);
                s.bind(new InetSocketAddress(InetAddress.getByAddress(new byte[] {127, 0, 0, 1}), puerto), 32);
                socket = s;
                break;
            } catch (IOException e) {
                s.close();
                ultimo = e;
            }
        }
        if (socket == null) throw ultimo;
        hilos.execute(this::aceptar);
    }

    public String raiz() {
        return "http://127.0.0.1:" + socket.getLocalPort() + "/" + clave + "/";
    }

    public void detener() {
        try {
            if (socket != null) socket.close();
        } catch (IOException ignorado) {
            // Se está cerrando igual.
        }
        hilos.shutdownNow();
        // Si quedaran vivas, al reabrir la app el WebView las reutilizaría y recibiría 404 por la clave vieja.
        for (Socket s : abiertos) cortar(s);
    }

    private static void cortar(Socket s) {
        try {
            s.close();
        } catch (IOException ignorado) {
            // Ya estaba cortada.
        }
    }

    private void aceptar() {
        while (!socket.isClosed()) {
            try {
                Socket cliente = socket.accept();
                try {
                    hilos.execute(() -> conversar(cliente));
                } catch (RuntimeException e) {
                    cortar(cliente); // el pool ya se cerró
                    return;
                }
            } catch (IOException e) {
                if (socket.isClosed()) return;
            }
        }
    }

    private void conversar(Socket cliente) {
        abiertos.add(cliente);
        if (socket.isClosed()) cortar(cliente); // entró justo mientras se apagaba
        try (Socket s = cliente) {
            s.setTcpNoDelay(true);
            s.setSoTimeout(30_000);
            InputStream entrada = new BufferedInputStream(s.getInputStream(), 16 << 10);
            OutputStream salida = new BufferedOutputStream(s.getOutputStream(), 64 << 10);
            while (true) {
                Pedido pedido = leer(entrada);
                if (pedido == null) return;
                Respuesta r;
                try {
                    r = resolver(pedido);
                } catch (InterruptedException e) {
                    return;
                } catch (Exception e) {
                    r = Respuesta.error(500, String.valueOf(e.getMessage()));
                }
                escribir(salida, pedido, r);
                if ("close".equalsIgnoreCase(pedido.cabeceras.get("connection"))) return;
            }
        } catch (IOException | RuntimeException ignorado) {
            // El navegador cortó: pasa siempre al adelantar un video o cerrar la app.
        } finally {
            abiertos.remove(cliente);
        }
    }

    private Respuesta resolver(Pedido pedido) throws Exception {
        String prefijo = "/" + clave + "/";
        if (!pedido.ruta.startsWith(prefijo)) return Respuesta.error(404, "No encontrado");
        pedido.ruta = pedido.ruta.substring(prefijo.length());
        Respuesta r = manejador.atender(pedido);
        return r == null ? Respuesta.error(404, "No encontrado") : r;
    }

    private static String linea(InputStream entrada, int[] cupo) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream(128);
        int c;
        while ((c = entrada.read()) != '\n') {
            if (c < 0) {
                if (b.size() == 0) return null;
                throw new EOFException();
            }
            if (--cupo[0] < 0) throw new IOException("Cabeceras demasiado largas");
            if (c != '\r') b.write(c);
        }
        return b.toString("UTF-8");
    }

    private static Pedido leer(InputStream entrada) throws IOException {
        int[] cupo = {MAX_CABECERAS};
        String primera = linea(entrada, cupo);
        if (primera == null) return null;
        String[] partes = primera.split(" ");
        if (partes.length != 3) throw new IOException("Pedido inválido");
        Pedido p = new Pedido();
        p.metodo = partes[0];
        String destino = partes[1];
        int corte = destino.indexOf('?');
        p.ruta = URLDecoder.decode((corte < 0 ? destino : destino.substring(0, corte)).replace("+", "%2B"), "UTF-8");
        if (corte >= 0) {
            for (String par : destino.substring(corte + 1).split("&")) {
                int igual = par.indexOf('=');
                if (igual > 0) p.parametros.put(URLDecoder.decode(par.substring(0, igual), "UTF-8"), URLDecoder.decode(par.substring(igual + 1), "UTF-8"));
            }
        }
        String l;
        while ((l = linea(entrada, cupo)) != null && !l.isEmpty()) {
            int dos = l.indexOf(':');
            if (dos > 0) p.cabeceras.put(l.substring(0, dos).trim().toLowerCase(Locale.ROOT), l.substring(dos + 1).trim());
        }
        String largo = p.cabeceras.get("content-length");
        if (largo != null) {
            int n = Integer.parseInt(largo);
            if (n < 0 || n > MAX_CUERPO) throw new IOException("Cuerpo demasiado grande");
            p.cuerpo = new byte[n];
            int leido = 0;
            while (leido < n) {
                int k = entrada.read(p.cuerpo, leido, n - leido);
                if (k < 0) throw new EOFException();
                leido += k;
            }
        }
        return p;
    }

    /** Interpreta "bytes=a-b". Devuelve {desde, hasta} inclusive, null si no hay rango, o vacío si es imposible. */
    static long[] rango(String cabecera, long total) {
        if (cabecera == null || !cabecera.startsWith("bytes=") || cabecera.contains(",")) return null;
        try {
            String r = cabecera.substring(6).trim();
            int guion = r.indexOf('-');
            if (guion < 0) return null;
            long desde;
            long hasta = total - 1;
            if (guion == 0) {
                desde = Math.max(0, total - Long.parseLong(r.substring(1)));
            } else {
                desde = Long.parseLong(r.substring(0, guion));
                if (guion < r.length() - 1) hasta = Math.min(hasta, Long.parseLong(r.substring(guion + 1)));
            }
            return desde > hasta || desde >= total ? new long[0] : new long[] {desde, hasta};
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static void escribir(OutputStream salida, Pedido pedido, Respuesta r) throws IOException {
        long[] tramo = r.estado == 200 ? rango(pedido.cabeceras.get("range"), r.largo) : null;
        boolean imposible = tramo != null && tramo.length == 0;
        int estado = imposible ? 416 : tramo != null ? 206 : r.estado;
        long desde = tramo != null && !imposible ? tramo[0] : 0;
        long cuantos = imposible ? 0 : tramo != null ? tramo[1] - tramo[0] + 1 : r.largo;

        StringBuilder c = new StringBuilder(512);
        c.append("HTTP/1.1 ").append(estado).append(estado < 400 ? " OK" : " Error").append("\r\n");
        if (r.tipo != null) c.append("Content-Type: ").append(r.tipo).append("\r\n");
        if (estado != 204) c.append("Content-Length: ").append(cuantos).append("\r\nAccept-Ranges: bytes\r\n");
        if (imposible) c.append("Content-Range: bytes */").append(r.largo).append("\r\n");
        else if (tramo != null) c.append("Content-Range: bytes ").append(tramo[0]).append('-').append(tramo[1]).append('/').append(r.largo).append("\r\n");
        c.append("Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n");
        c.append("Cross-Origin-Resource-Policy: same-origin\r\nContent-Security-Policy: ").append(CSP).append("\r\n");
        for (Map.Entry<String, String> e : r.extra.entrySet()) c.append(e.getKey()).append(": ").append(e.getValue().replaceAll("[\\r\\n]", " ")).append("\r\n");
        salida.write(c.append("\r\n").toString().getBytes(StandardCharsets.UTF_8));

        if (r.fuente != null && cuantos > 0 && !"HEAD".equals(pedido.metodo)) {
            try (InputStream datos = r.fuente.abrir(desde)) {
                byte[] bloque = new byte[64 << 10];
                while (cuantos > 0) {
                    int n = datos.read(bloque, 0, (int) Math.min(bloque.length, cuantos));
                    if (n < 0) throw new EOFException("El archivo se cortó");
                    salida.write(bloque, 0, n);
                    cuantos -= n;
                }
            }
        }
        salida.flush();
    }
}
