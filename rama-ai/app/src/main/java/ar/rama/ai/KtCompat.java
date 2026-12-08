package ar.rama.ai;

import java.io.File;
import java.nio.charset.Charset;
import java.util.List;
import kotlin.collections.CollectionsKt;
import kotlin.io.FilesKt;
import kotlin.jvm.functions.Function1;
import kotlin.sequences.Sequence;
import kotlin.text.Charsets;
import kotlin.text.MatchResult;
import kotlin.text.Regex;
import kotlin.text.StringsKt;

/**
 * Puente para el código heredado de Rama AI 4.1 (reconstruido desde el APK).
 * Kotlin genera métodos sintéticos {@code xxx$default} para los parámetros con valor por
 * defecto; Java no puede llamarlos. Estas versiones aplican la misma máscara de bits
 * y delegan en la función completa de la biblioteca estándar.
 */
public final class KtCompat {
    KtCompat() {}

    @SuppressWarnings("unchecked")
    private static <T extends Throwable> RuntimeException lanzar(Throwable t) throws T { throw (T) t; }
    public static RuntimeException sneaky(Throwable t) { return KtCompat.<RuntimeException>lanzar(t); }
    static boolean b(int mask, int bit) { return (mask & bit) != 0; }

    public static MatchResult find$default(Regex r, CharSequence in, int start, int mask, Object o) {
        return r.find(in, b(mask, 2) ? 0 : start);
    }

    public static Sequence<MatchResult> findAll$default(Regex r, CharSequence in, int start, int mask, Object o) {
        return r.findAll(in, b(mask, 2) ? 0 : start);
    }

    public static boolean startsWith$default(String s, String p, boolean ic, int mask, Object o) {
        return StringsKt.startsWith(s, p, b(mask, 2) ? false : ic);
    }

    public static boolean startsWith$default(CharSequence s, CharSequence p, boolean ic, int mask, Object o) {
        return StringsKt.startsWith(s, p, b(mask, 2) ? false : ic);
    }

    public static boolean startsWith$default(CharSequence s, char c, boolean ic, int mask, Object o) {
        return StringsKt.startsWith(s, c, b(mask, 2) ? false : ic);
    }

    public static boolean endsWith$default(String s, String p, boolean ic, int mask, Object o) {
        return StringsKt.endsWith(s, p, b(mask, 2) ? false : ic);
    }

    public static boolean endsWith$default(CharSequence s, CharSequence p, boolean ic, int mask, Object o) {
        return StringsKt.endsWith(s, p, b(mask, 2) ? false : ic);
    }

    public static boolean endsWith$default(CharSequence s, char c, boolean ic, int mask, Object o) {
        return StringsKt.endsWith(s, c, b(mask, 2) ? false : ic);
    }

    public static boolean contains$default(CharSequence s, CharSequence p, boolean ic, int mask, Object o) {
        return StringsKt.contains(s, p, b(mask, 2) ? false : ic);
    }

    public static boolean contains$default(CharSequence s, char c, boolean ic, int mask, Object o) {
        return StringsKt.contains(s, c, b(mask, 2) ? false : ic);
    }

    public static List<String> split$default(CharSequence s, String[] d, boolean ic, int limit, int mask, Object o) {
        return StringsKt.split(s, d, b(mask, 2) ? false : ic, b(mask, 4) ? 0 : limit);
    }

    public static List<String> split$default(CharSequence s, char[] d, boolean ic, int limit, int mask, Object o) {
        return StringsKt.split(s, d, b(mask, 2) ? false : ic, b(mask, 4) ? 0 : limit);
    }

    public static String replace$default(String s, String a, String r, boolean ic, int mask, Object o) {
        return StringsKt.replace(s, a, r, b(mask, 4) ? false : ic);
    }

    public static String replace$default(String s, char a, char r, boolean ic, int mask, Object o) {
        return StringsKt.replace(s, a, r, b(mask, 4) ? false : ic);
    }

    public static int indexOf$default(CharSequence s, String p, int start, boolean ic, int mask, Object o) {
        return StringsKt.indexOf(s, p, b(mask, 2) ? 0 : start, b(mask, 4) ? false : ic);
    }

    public static int indexOf$default(CharSequence s, char c, int start, boolean ic, int mask, Object o) {
        return StringsKt.indexOf(s, c, b(mask, 2) ? 0 : start, b(mask, 4) ? false : ic);
    }

    public static int lastIndexOf$default(CharSequence s, String p, int start, boolean ic, int mask, Object o) {
        return StringsKt.lastIndexOf(s, p, b(mask, 2) ? StringsKt.getLastIndex(s) : start, b(mask, 4) ? false : ic);
    }

    public static String substringBefore$default(String s, char d, String missing, int mask, Object o) {
        return StringsKt.substringBefore(s, d, b(mask, 2) ? s : missing);
    }

    public static String substringBefore$default(String s, String d, String missing, int mask, Object o) {
        return StringsKt.substringBefore(s, d, b(mask, 2) ? s : missing);
    }

    public static String substringBeforeLast$default(String s, char d, String missing, int mask, Object o) {
        return StringsKt.substringBeforeLast(s, d, b(mask, 2) ? s : missing);
    }

    public static String substringBeforeLast$default(String s, String d, String missing, int mask, Object o) {
        return StringsKt.substringBeforeLast(s, d, b(mask, 2) ? s : missing);
    }

    public static String substringAfter$default(String s, char d, String missing, int mask, Object o) {
        return StringsKt.substringAfter(s, d, b(mask, 2) ? s : missing);
    }

    public static String substringAfter$default(String s, String d, String missing, int mask, Object o) {
        return StringsKt.substringAfter(s, d, b(mask, 2) ? s : missing);
    }

    public static String substringAfterLast$default(String s, char d, String missing, int mask, Object o) {
        return StringsKt.substringAfterLast(s, d, b(mask, 2) ? s : missing);
    }

    public static String substringAfterLast$default(String s, String d, String missing, int mask, Object o) {
        return StringsKt.substringAfterLast(s, d, b(mask, 2) ? s : missing);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public static String joinToString$default(Iterable it, CharSequence sep, CharSequence prefix, CharSequence postfix,
                                              int limit, CharSequence truncated, Function1 transform, int mask, Object o) {
        return CollectionsKt.joinToString(it,
                b(mask, 1) ? ", " : sep,
                b(mask, 2) ? "" : prefix,
                b(mask, 4) ? "" : postfix,
                b(mask, 8) ? -1 : limit,
                b(mask, 16) ? "..." : truncated,
                b(mask, 32) ? null : transform);
    }

    public static String readText$default(File f, Charset cs, int mask, Object o) {
        return FilesKt.readText(f, b(mask, 1) ? Charsets.UTF_8 : cs);
    }

    public static void writeText$default(File f, String text, Charset cs, int mask, Object o) {
        FilesKt.writeText(f, text, b(mask, 2) ? Charsets.UTF_8 : cs);
    }
}
