package ar.rama.ai;

import android.graphics.Typeface;
import android.text.SpannableStringBuilder;
import android.text.TextPaint;
import android.text.style.BackgroundColorSpan;
import android.text.style.ClickableSpan;
import android.text.style.ForegroundColorSpan;
import android.text.style.LeadingMarginSpan;
import android.text.style.RelativeSizeSpan;
import android.text.style.StyleSpan;
import android.view.View;
import ar.rama.ai.motor.Enfasis;
import ar.rama.ai.motor.Formato;
import ar.rama.ai.motor.Marca;
import ar.rama.ai.motor.Resultado;
import ar.rama.ai.motor.TextoFormateado;
import java.util.List;
import kotlin.Unit;
import kotlin.collections.CollectionsKt;
import kotlin.jvm.functions.Function1;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.MatchResult;
import kotlin.text.Regex;
import kotlin.text.StringsKt;
public final class Markdown {
    static final String VALLA = "```";
    static int sangria;
    public static final Markdown INSTANCE = new Markdown();
    static final Regex CITA = new Regex("\\[(\\d{1,2})]");
    static final Regex ITEM = new Regex("^(\\s*)(•  |\\d{1,2}[.)] )");
    public /* synthetic */ class WhenMappings {
        public static final /* synthetic */ int[] $EnumSwitchMapping$0;

        static {
            int[] iArr = new int[Enfasis.values().length];
            try {
                iArr[Enfasis.NEGRITA.ordinal()] = 1;
            } catch (NoSuchFieldError unused) {
            }
            try {
                iArr[Enfasis.CURSIVA.ordinal()] = 2;
            } catch (NoSuchFieldError unused2) {
            }
            try {
                iArr[Enfasis.CODIGO.ordinal()] = 3;
            } catch (NoSuchFieldError unused3) {
            }
            try {
                iArr[Enfasis.TITULO.ordinal()] = 4;
            } catch (NoSuchFieldError unused4) {
            }
            $EnumSwitchMapping$0 = iArr;
        }
    }

    Markdown() {
    }

    public final int getSangria() {
        return sangria;
    }

    public final void setSangria(int i) {
        sangria = i;
    }

    /* JADX WARN: Multi-variable type inference failed */
    public static /* synthetic */ CharSequence formatear$default(Markdown markdown, String str, List list, Function1 function1, int i, Object obj) {
        if ((i & 2) != 0) {
            list = CollectionsKt.emptyList();
        }
        if ((i & 4) != 0) {
            function1 = null;
        }
        return markdown.formatear(str, list, function1);
    }

    public final CharSequence formatear(String markdown, List<Resultado> fuentes, Function1<? super String, Unit> alAbrir) {
        String strTrim;
        Intrinsics.checkNotNullParameter(markdown, "markdown");
        Intrinsics.checkNotNullParameter(fuentes, "fuentes");
        SpannableStringBuilder spannableStringBuilder = new SpannableStringBuilder();
        List listSplit$default = KtCompat.split$default((CharSequence) markdown, new String[]{VALLA}, false, 0, 6, (Object) null);
        int i = 0;
        for (Object obj : listSplit$default) {
            int i2 = i + 1;
            if (i < 0) {
                CollectionsKt.throwIndexOverflow();
            }
            String str = (String) obj;
            if (i % 2 == 1) {
                List<String> listLines = StringsKt.lines(StringsKt.trimEnd((CharSequence) str).toString());
                if (listLines.size() > 1 && new Regex("[A-Za-z0-9+#._-]{0,20}").matches(StringsKt.trim((CharSequence) CollectionsKt.first((List) listLines)).toString())) {
                    strTrim = KtCompat.joinToString$default(CollectionsKt.drop(listLines, 1), "\n", null, null, 0, null, null, 62, null);
                } else {
                    strTrim = StringsKt.trim(str, '\n');
                }
                SpannableStringBuilder spannableStringBuilder2 = spannableStringBuilder;
                if (spannableStringBuilder2.length() > 0 && !KtCompat.endsWith$default((CharSequence) spannableStringBuilder2, (CharSequence) "\n", false, 2, (Object) null)) {
                    spannableStringBuilder.append('\n');
                }
                int length = spannableStringBuilder.length();
                spannableStringBuilder.append((CharSequence) strTrim);
                int length2 = spannableStringBuilder.length();
                Typeface MONOSPACE = Typeface.MONOSPACE;
                Intrinsics.checkNotNullExpressionValue(MONOSPACE, "MONOSPACE");
                spannableStringBuilder.setSpan(new SpanFuente(MONOSPACE), length, length2, 33);
                spannableStringBuilder.setSpan(new ForegroundColorSpan(Colores.TEXTO), length, length2, 33);
                spannableStringBuilder.setSpan(new BackgroundColorSpan(Colores.SUPERFICIE_ALTA), length, length2, 33);
                spannableStringBuilder.setSpan(new RelativeSizeSpan(0.9f), length, length2, 33);
                if (i < listSplit$default.size() - 1) {
                    spannableStringBuilder.append('\n');
                }
            } else {
                INSTANCE.agregarTexto(spannableStringBuilder, str);
            }
            i = i2;
        }
        if (!fuentes.isEmpty()) {
            marcarCitas(spannableStringBuilder, fuentes, alAbrir);
        }
        return spannableStringBuilder;
    }

    final void agregarTexto(SpannableStringBuilder salida, String markdown) {
        String str = markdown;
        if (str.length() == 0) {
            return;
        }
        try {
            TextoFormateado textoFormateadoAnalizar = Formato.INSTANCE.analizar(markdown);
            int length = salida.length();
            salida.append((CharSequence) textoFormateadoAnalizar.getTexto());
            if (sangria > 0) {
                int length2 = 0;
                for (String str2 : KtCompat.split$default((CharSequence) textoFormateadoAnalizar.getTexto(), new char[]{'\n'}, false, 0, 6, (Object) null)) {
                    MatchResult matchResultFind$default = KtCompat.find$default(ITEM, str2, 0, 2, null);
                    if (matchResultFind$default != null) {
                        int i = length + length2;
                        salida.setSpan(new LeadingMarginSpan.Standard(0, ((matchResultFind$default.getGroupValues().get(1).length() * sangria) / 3) + (KtCompat.startsWith$default(matchResultFind$default.getGroupValues().get(2), "•", false, 2, (Object) null) ? sangria : (sangria * 13) / 10)), i, str2.length() + i, 33);
                    }
                    length2 += str2.length() + 1;
                }
            }
            for (Marca marca : textoFormateadoAnalizar.getMarcas()) {
                int desde = marca.getDesde() + length;
                int hasta = marca.getHasta() + length;
                if (desde < hasta && hasta <= salida.length()) {
                    int i2 = WhenMappings.$EnumSwitchMapping$0[marca.getEnfasis().ordinal()];
                    if (i2 == 1) {
                        salida.setSpan(new SpanFuente(Fuentes.INSTANCE.de(Peso.NEGRITA)), desde, hasta, 33);
                        salida.setSpan(new ForegroundColorSpan(Colores.TEXTO), desde, hasta, 33);
                    } else if (i2 == 2) {
                        salida.setSpan(new StyleSpan(2), desde, hasta, 33);
                    } else if (i2 == 3) {
                        Typeface MONOSPACE = Typeface.MONOSPACE;
                        Intrinsics.checkNotNullExpressionValue(MONOSPACE, "MONOSPACE");
                        salida.setSpan(new SpanFuente(MONOSPACE), desde, hasta, 33);
                        salida.setSpan(new ForegroundColorSpan(Colores.TEXTO), desde, hasta, 33);
                        salida.setSpan(new BackgroundColorSpan(Colores.SUPERFICIE_ALTA), desde, hasta, 33);
                        salida.setSpan(new RelativeSizeSpan(0.92f), desde, hasta, 33);
                    } else if (i2 == 4) {
                        salida.setSpan(new SpanFuente(Fuentes.INSTANCE.de(Peso.NEGRITA)), desde, hasta, 33);
                        salida.setSpan(new ForegroundColorSpan(Colores.TEXTO), desde, hasta, 33);
                        salida.setSpan(new RelativeSizeSpan(1.12f), desde, hasta, 33);
                    }
                }
            }
        } catch (Exception unused) {
            salida.append((CharSequence) str);
        }
    }

    final void marcarCitas(SpannableStringBuilder texto, List<Resultado> fuentes, Function1<? super String, Unit> alAbrir) {
        for (MatchResult matchResult : kotlin.sequences.SequencesKt.asIterable(KtCompat.findAll$default(CITA, texto, 0, 2, null))) {
            Resultado resultado = (Resultado) CollectionsKt.getOrNull(fuentes, Integer.parseInt(matchResult.getGroupValues().get(1)) - 1);
            if (resultado != null) {
                int first = matchResult.getRange().getFirst();
                int last = matchResult.getRange().getLast() + 1;
                texto.setSpan(new SpanFuente(Fuentes.INSTANCE.de(Peso.NEGRITA)), first, last, 33);
                texto.setSpan(new RelativeSizeSpan(0.85f), first, last, 33);
                texto.setSpan(new BackgroundColorSpan(Colores.INSTANCE.alfa(Colores.ACENTO, 0.16f)), first, last, 33);
                if (alAbrir != null) {
                    texto.setSpan(new AnonymousClass1(alAbrir, resultado), first, last, 33);
                } else {
                    texto.setSpan(new ForegroundColorSpan(Colores.ACENTO_CLARO), first, last, 33);
                }
            }
        }
    }
    /* renamed from: ar.rama.ai.Markdown$marcarCitas$1, reason: invalid class name */
    public static final class AnonymousClass1 extends ClickableSpan {
        final /* synthetic */ Function1<String, Unit> $alAbrir;
        final /* synthetic */ Resultado $fuente;

        /* JADX WARN: Multi-variable type inference failed */
        AnonymousClass1(Function1<? super String, Unit> function1, Resultado resultado) {
            this.$alAbrir = (kotlin.jvm.functions.Function1) function1;
            this.$fuente = resultado;
        }

        @Override // android.text.style.ClickableSpan
        public void onClick(View vista) {
            Intrinsics.checkNotNullParameter(vista, "vista");
            this.$alAbrir.invoke(this.$fuente.getUrl());
        }

        @Override // android.text.style.ClickableSpan, android.text.style.CharacterStyle
        public void updateDrawState(TextPaint pintura) {
            Intrinsics.checkNotNullParameter(pintura, "pintura");
            pintura.setColor(Colores.ACENTO_CLARO);
            pintura.setUnderlineText(false);
        }
    }
}
