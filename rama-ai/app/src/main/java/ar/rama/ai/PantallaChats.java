package ar.rama.ai;

import android.app.Activity;
import android.graphics.drawable.Drawable;
import android.text.TextUtils;
import android.text.format.DateUtils;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import ar.rama.ai.motor.Conversaciones;
import ar.rama.ai.motor.ResumenConversacion;
import java.util.Iterator;
import java.util.List;
import kotlin.Unit;
import kotlin.collections.CollectionsKt;
import kotlin.jvm.functions.Function0;
import kotlin.jvm.functions.Function1;
import kotlin.jvm.internal.Intrinsics;
import kotlin.ranges.RangesKt;
import kotlin.text.StringsKt;
import kotlin.uuid.Uuid;
public final class PantallaChats {
    final Activity actividad;
    final Function1<String, Unit> alAbrir;
    final Function0<Unit> alBorrarActual;
    final Function0<Unit> alNuevo;
    final Function0<String> chatActual;
    final Conversaciones conversaciones;
    final HojaInferior hoja;
    final LinearLayout lista;
    final FrameLayout raiz;
    final View vista;

    /* JADX WARN: Multi-variable type inference failed */
    public PantallaChats(Activity actividad, FrameLayout raiz, Conversaciones conversaciones, HojaInferior hoja, Function0<String> chatActual, Function1<? super String, Unit> alAbrir, Function0<Unit> alNuevo, Function0<Unit> alBorrarActual) {
        Intrinsics.checkNotNullParameter(actividad, "actividad");
        Intrinsics.checkNotNullParameter(raiz, "raiz");
        Intrinsics.checkNotNullParameter(conversaciones, "conversaciones");
        Intrinsics.checkNotNullParameter(hoja, "hoja");
        Intrinsics.checkNotNullParameter(chatActual, "chatActual");
        Intrinsics.checkNotNullParameter(alAbrir, "alAbrir");
        Intrinsics.checkNotNullParameter(alNuevo, "alNuevo");
        Intrinsics.checkNotNullParameter(alBorrarActual, "alBorrarActual");
        this.actividad = actividad;
        this.raiz = raiz;
        this.conversaciones = conversaciones;
        this.hoja = hoja;
        this.chatActual = chatActual;
        this.alAbrir = (kotlin.jvm.functions.Function1) alAbrir;
        this.alNuevo = alNuevo;
        this.alBorrarActual = alBorrarActual;
        LinearLayout linearLayout = new LinearLayout(actividad);
        linearLayout.setOrientation(1);
        this.lista = linearLayout;
        this.vista = construir();
    }

    public final View getVista() {
        return this.vista;
    }

    public final boolean getVisible() {
        return this.vista.getVisibility() == 0;
    }

    final View construir() {
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        linearLayout.setBackgroundColor(Colores.FONDO);
        linearLayout.setVisibility(8);
        linearLayout.setClickable(true);
        LinearLayout linearLayout2 = new LinearLayout(this.actividad);
        linearLayout2.setOrientation(0);
        linearLayout2.setGravity(16);
        LinearLayout linearLayout3 = linearLayout2;
        linearLayout2.setPadding(TemaKt.dp(linearLayout3, 14.0f), TemaKt.dp(linearLayout3, 12.0f), TemaKt.dp(linearLayout3, 14.0f), TemaKt.dp(linearLayout3, 8.0f));
        linearLayout2.addView(VistasKt.botonIcono(this.actividad, Trazos.INSTANCE.atras(), "Volver", (Uuid.SIZE_BITS & 4) != 0 ? 42.0f : 0.0f, (Uuid.SIZE_BITS & 8) != 0 ? 20.0f : 0.0f, (Uuid.SIZE_BITS & 16) != 0 ? -5656646 : 0, (Uuid.SIZE_BITS & 32) != 0 ? -15263200 : 0, (Uuid.SIZE_BITS & 64) != 0 ? -14539218 : 0, (Uuid.SIZE_BITS & Uuid.SIZE_BITS) != 0 ? false : false, new PantallaChats$$ExternalSyntheticLambda6(this)));
        TextView textView = new TextView(this.actividad);
        textView.setText("Tus chats");
        TemaKt.estilo(textView, 20.0f, Colores.TEXTO, Peso.NEGRITA, 1.0f);
        linearLayout2.addView(textView, VistasKt.lp(0, -2, 1.0f, new PantallaChats$$ExternalSyntheticLambda7(this)));
        linearLayout2.addView(VistasKt.botonIcono(this.actividad, Trazos.INSTANCE.papelera(), "Borrar todos los chats", (Uuid.SIZE_BITS & 4) != 0 ? 42.0f : 0.0f, (Uuid.SIZE_BITS & 8) != 0 ? 20.0f : 0.0f, (Uuid.SIZE_BITS & 16) != 0 ? -5656646 : Colores.TEXTO_2, (Uuid.SIZE_BITS & 32) != 0 ? -15263200 : 0, (Uuid.SIZE_BITS & 64) != 0 ? -14539218 : 0, (Uuid.SIZE_BITS & Uuid.SIZE_BITS) != 0 ? false : false, new PantallaChats$$ExternalSyntheticLambda8(this)));
        linearLayout.addView(linearLayout3);
        linearLayout.addView(VistasKt.boton$default(this.actividad, "Chat nuevo", Integer.valueOf(Colores.ACENTO), Trazos.INSTANCE.mas(), false, new PantallaChats$$ExternalSyntheticLambda9(this), 8, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaChats$$ExternalSyntheticLambda10(this), 4, null));
        ScrollView scrollView = new ScrollView(this.actividad);
        scrollView.setVerticalScrollBarEnabled(false);
        scrollView.setClipToPadding(false);
        ScrollView scrollView2 = scrollView;
        scrollView.setPadding(TemaKt.dp(scrollView2, 16.0f), 0, TemaKt.dp(scrollView2, 16.0f), TemaKt.dp(scrollView2, 24.0f));
        scrollView.addView(this.lista);
        linearLayout.addView(scrollView2, VistasKt.lp$default(-1, 0, 1.0f, null, 8, null));
        LinearLayout linearLayout4 = linearLayout;
        this.raiz.addView(linearLayout4, new FrameLayout.LayoutParams(-1, -1));
        return linearLayout4;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construir$lambda$3(PantallaChats pantallaChats) {
        pantallaChats.ocultar();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construir$lambda$5(PantallaChats pantallaChats, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.leftMargin = pantallaChats.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construir$lambda$6(PantallaChats pantallaChats) {
        pantallaChats.confirmarBorrarTodo();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construir$lambda$7(PantallaChats pantallaChats) {
        pantallaChats.ocultar();
        pantallaChats.alNuevo.invoke();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit construir$lambda$8(PantallaChats pantallaChats, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.setMargins(pantallaChats.dp(16.0f), pantallaChats.dp(6.0f), pantallaChats.dp(16.0f), pantallaChats.dp(14.0f));
        return Unit.INSTANCE;
    }

    public final void mostrar() {
        refrescar();
        this.vista.setVisibility(0);
        this.vista.setTranslationX(-RangesKt.coerceAtLeast((float) this.vista.getWidth(), (float) dp(300.0f)));
        this.vista.setAlpha(0.6f);
        this.vista.animate().translationX(0.0f).alpha(1.0f).setDuration(240L).setInterpolator(new DecelerateInterpolator(2.0f)).start();
    }

    public final void ocultar() {
        if (getVisible()) {
            this.vista.animate().translationX(-this.vista.getWidth()).alpha(0.4f).setDuration(200L).withEndAction(new PantallaChats$$ExternalSyntheticLambda17(this)).start();
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void ocultar$lambda$10(PantallaChats pantallaChats) {
        pantallaChats.vista.setVisibility(8);
    }

    public final void refrescar() {
        List<ResumenConversacion> listEmptyList;
        this.lista.removeAllViews();
        try {
            listEmptyList = this.conversaciones.listar();
        } catch (Exception unused) {
            listEmptyList = CollectionsKt.emptyList();
        }
        if (listEmptyList.isEmpty()) {
            this.lista.addView(vacio());
            return;
        }
        this.lista.addView(VistasKt.rotulo$default(this.actividad, listEmptyList.size() + " guardados", 0, 2, null), VistasKt.lp$default(-2, -2, 0.0f, new PantallaChats$$ExternalSyntheticLambda5(this), 4, null));
        Iterator<ResumenConversacion> it = listEmptyList.iterator();
        while (it.hasNext()) {
            this.lista.addView(fila(it.next()));
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit refrescar$lambda$11(PantallaChats pantallaChats, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = pantallaChats.dp(10.0f);
        return Unit.INSTANCE;
    }

    final View vacio() {
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        linearLayout.setGravity(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 48.0f), TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 12.0f));
        Icono icono = new Icono(Trazos.INSTANCE.chats(), Colores.TEXTO_3, 1.8f, false, null, 24, null);
        ImageView imageView = new ImageView(this.actividad);
        imageView.setImageDrawable(icono);
        linearLayout.addView(imageView, VistasKt.lp$default(TemaKt.dp(linearLayout2, 56.0f), TemaKt.dp(linearLayout2, 56.0f), 0.0f, new PantallaChats$$ExternalSyntheticLambda22(linearLayout), 4, null));
        TextView textView = new TextView(this.actividad);
        textView.setText("Todavía no hay chats guardados");
        TemaKt.estilo(textView, 16.0f, Colores.TEXTO, Peso.NEGRITA, 1.2f);
        textView.setGravity(17);
        linearLayout.addView(textView);
        TextView textView2 = new TextView(this.actividad);
        textView2.setText("Cada conversación se guarda sola apenas escribís algo, y queda acá hasta que la borres.");
        TemaKt.estilo(textView2, 13.5f, Colores.TEXTO_2, Peso.NORMAL, 1.35f);
        textView2.setGravity(17);
        linearLayout.addView(textView2, VistasKt.lp$default(-1, -2, 0.0f, new PantallaChats$$ExternalSyntheticLambda23(linearLayout), 4, null));
        return linearLayout2;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit vacio$lambda$18$lambda$14(LinearLayout linearLayout, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = TemaKt.dp(linearLayout, 14.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit vacio$lambda$18$lambda$17(LinearLayout linearLayout, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = TemaKt.dp(linearLayout, 6.0f);
        return Unit.INSTANCE;
    }

    final View fila(ResumenConversacion resumen) {
        Drawable drawablePulsable;
        Character chValueOf;
        String string;
        boolean zAreEqual = Intrinsics.areEqual(resumen.getId(), this.chatActual.invoke());
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        int i = 0;
        linearLayout.setOrientation(0);
        linearLayout.setGravity(16);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 8.0f), TemaKt.dp(linearLayout2, 12.0f));
        float fDp = TemaKt.dp(linearLayout2, 12.0f);
        if (zAreEqual) {
            drawablePulsable = TemaKt.pulsable(Colores.SUPERFICIE_ALTA, fDp, Colores.INSTANCE.alfa(Colores.ACENTO, 0.6f), TemaKt.dp(linearLayout2, 1.0f));
        } else {
            drawablePulsable = TemaKt.pulsable(Colores.SUPERFICIE, fDp, Colores.BORDE_TENUE, TemaKt.dp(linearLayout2, 1.0f));
        }
        linearLayout.setBackground(drawablePulsable);
        linearLayout.setOnClickListener(new PantallaChats$$ExternalSyntheticLambda11(this, resumen));
        linearLayout.setOnLongClickListener(new PantallaChats$$ExternalSyntheticLambda12(this, resumen));
        String string2 = StringsKt.trim((CharSequence) resumen.getTitulo()).toString();
        while (true) {
            if (i >= string2.length()) {
                chValueOf = null;
                break;
            }
            char cCharAt = string2.charAt(i);
            if (Character.isLetterOrDigit(cCharAt)) {
                chValueOf = Character.valueOf(cCharAt);
                break;
            }
            i++;
        }
        if (chValueOf == null || (string = Character.valueOf(Character.toUpperCase(chValueOf.charValue())).toString()) == null) {
            string = "#";
        }
        TextView textView = new TextView(this.actividad);
        textView.setText(string);
        TemaKt.estilo(textView, 15.0f, Colores.TEXTO_2, Peso.NEGRITA, 1.0f);
        textView.setGravity(17);
        textView.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, TemaKt.dp(this.actividad, 10.0f), 0, 0, null, 28, null));
        linearLayout.addView(textView, VistasKt.lp$default(dp(40.0f), dp(40.0f), 0.0f, new PantallaChats$$ExternalSyntheticLambda13(this), 4, null));
        LinearLayout linearLayout3 = new LinearLayout(this.actividad);
        linearLayout3.setOrientation(1);
        TextView textView2 = new TextView(this.actividad);
        textView2.setText(resumen.getTitulo());
        TemaKt.estilo(textView2, 14.5f, Colores.TEXTO, Peso.NEGRITA, 1.2f);
        textView2.setMaxLines(2);
        textView2.setEllipsize(TextUtils.TruncateAt.END);
        linearLayout3.addView(textView2);
        CharSequence relativeTimeSpanString = DateUtils.getRelativeTimeSpanString(resumen.getActualizada(), System.currentTimeMillis(), 60000L);
        TextView textView3 = new TextView(this.actividad);
        StringBuilder sb = new StringBuilder();
        sb.append((Object) relativeTimeSpanString);
        sb.append(" · ");
        sb.append(resumen.getCantidadMensajes());
        sb.append(" mensajes");
        sb.append(zAreEqual ? " · abierto" : "");
        textView3.setText(sb.toString());
        TemaKt.estilo(textView3, 12.0f, zAreEqual ? Colores.ACENTO_CLARO : Colores.TEXTO_3, Peso.MEDIO, 1.0f);
        linearLayout3.addView(textView3, VistasKt.lp$default(-2, -2, 0.0f, new PantallaChats$$ExternalSyntheticLambda14(this), 4, null));
        linearLayout.addView(linearLayout3, VistasKt.lp$default(0, -2, 1.0f, null, 8, null));
        linearLayout.addView(VistasKt.botonIcono(this.actividad, Trazos.INSTANCE.lapiz(), "Opciones de «" + resumen.getTitulo() + (char) 187, (Uuid.SIZE_BITS & 4) != 0 ? 42.0f : 36.0f, (Uuid.SIZE_BITS & 8) != 0 ? 20.0f : 16.0f, (Uuid.SIZE_BITS & 16) != 0 ? -5656646 : Colores.TEXTO_3, (Uuid.SIZE_BITS & 32) != 0 ? -15263200 : 0, (Uuid.SIZE_BITS & 64) != 0 ? -14539218 : 0, (Uuid.SIZE_BITS & Uuid.SIZE_BITS) != 0 ? false : false, new PantallaChats$$ExternalSyntheticLambda15(this, resumen)));
        FrameLayout frameLayout = new FrameLayout(this.actividad);
        frameLayout.addView(linearLayout2);
        frameLayout.setLayoutParams(VistasKt.lp$default(-1, -2, 0.0f, new PantallaChats$$ExternalSyntheticLambda16(frameLayout), 4, null));
        return frameLayout;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void fila$lambda$21$lambda$19(PantallaChats pantallaChats, ResumenConversacion resumenConversacion, View view) {
        pantallaChats.ocultar();
        pantallaChats.alAbrir.invoke(resumenConversacion.getId());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final boolean fila$lambda$21$lambda$20(PantallaChats pantallaChats, ResumenConversacion resumenConversacion, View view) {
        pantallaChats.opciones(resumenConversacion);
        return true;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit fila$lambda$24(PantallaChats pantallaChats, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.rightMargin = pantallaChats.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit fila$lambda$28(PantallaChats pantallaChats, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaChats.dp(3.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit fila$lambda$29(PantallaChats pantallaChats, ResumenConversacion resumenConversacion) {
        pantallaChats.opciones(resumenConversacion);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit fila$lambda$31$lambda$30(FrameLayout frameLayout, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = TemaKt.dp(frameLayout, 8.0f);
        return Unit.INSTANCE;
    }

    final void opciones(ResumenConversacion resumen) {
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        EditText editText = new EditText(this.actividad);
        editText.setText(resumen.getTitulo());
        TemaKt.estilo(editText, 15.5f, Colores.TEXTO, Peso.MEDIO, 1.2f);
        editText.setHintTextColor(Colores.TEXTO_3);
        editText.setHint("Nombre del chat");
        editText.setInputType(16385);
        EditText editText2 = editText;
        editText.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE_ALTA, TemaKt.dp(editText2, 14.0f), Colores.BORDE, TemaKt.dp(editText2, 1.0f), null, 16, null));
        TemaKt.relleno(editText2, TemaKt.dp(editText2, 14.0f), TemaKt.dp(editText2, 12.0f));
        editText.setSelection(editText.getText().length());
        linearLayout.addView(VistasKt.rotulo$default(this.actividad, "Nombre", 0, 2, null), VistasKt.lp$default(-2, -2, 0.0f, new PantallaChats$$ExternalSyntheticLambda0(this), 4, null));
        linearLayout.addView(editText2, VistasKt.lp$default(-1, -2, 0.0f, null, 12, null));
        linearLayout.addView(VistasKt.boton$default(this.actividad, "Guardar nombre", Integer.valueOf(Colores.ACENTO), Trazos.INSTANCE.visto(), false, new PantallaChats$$ExternalSyntheticLambda1(editText, this, resumen), 8, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaChats$$ExternalSyntheticLambda2(this), 4, null));
        linearLayout.addView(VistasKt.boton$default(this.actividad, "Borrar este chat", Integer.valueOf(Colores.PELIGRO), Trazos.INSTANCE.papelera(), false, new PantallaChats$$ExternalSyntheticLambda3(this, resumen), 8, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaChats$$ExternalSyntheticLambda4(this), 4, null));
        this.hoja.mostrar("Chat", linearLayout);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit opciones$lambda$34(PantallaChats pantallaChats, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = pantallaChats.dp(6.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit opciones$lambda$35(EditText editText, PantallaChats pantallaChats, ResumenConversacion resumenConversacion) {
        String string = StringsKt.trim((CharSequence) editText.getText().toString()).toString();
        if (string.length() > 0) {
            try {
                pantallaChats.conversaciones.renombrar(resumenConversacion.getId(), string);
            } catch (Exception unused) {
            }
        }
        HojaInferior.cerrar$default(pantallaChats.hoja, false, 1, null);
        pantallaChats.refrescar();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit opciones$lambda$36(PantallaChats pantallaChats, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaChats.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit opciones$lambda$37(PantallaChats pantallaChats, ResumenConversacion resumenConversacion) {
        try {
            pantallaChats.conversaciones.borrar(resumenConversacion.getId());
        } catch (Exception unused) {
        }
        if (Intrinsics.areEqual(resumenConversacion.getId(), pantallaChats.chatActual.invoke())) {
            pantallaChats.alBorrarActual.invoke();
        }
        HojaInferior.cerrar$default(pantallaChats.hoja, false, 1, null);
        pantallaChats.refrescar();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit opciones$lambda$38(PantallaChats pantallaChats, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaChats.dp(10.0f);
        return Unit.INSTANCE;
    }

    final void confirmarBorrarTodo() {
        LinearLayout linearLayout = new LinearLayout(this.actividad);
        linearLayout.setOrientation(1);
        TextView textView = new TextView(this.actividad);
        textView.setText("Se borran todas las conversaciones guardadas en este teléfono. No se puede deshacer.");
        TemaKt.estilo(textView, 14.5f, Colores.TEXTO_2, Peso.NORMAL, 1.35f);
        linearLayout.addView(textView);
        linearLayout.addView(VistasKt.boton$default(this.actividad, "Sí, borrar todo", Integer.valueOf(Colores.PELIGRO), Trazos.INSTANCE.papelera(), false, new PantallaChats$$ExternalSyntheticLambda18(this), 8, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaChats$$ExternalSyntheticLambda19(this), 4, null));
        linearLayout.addView(VistasKt.boton$default(this.actividad, "Cancelar", null, null, false, new PantallaChats$$ExternalSyntheticLambda20(this), 14, null), VistasKt.lp$default(-1, -2, 0.0f, new PantallaChats$$ExternalSyntheticLambda21(this), 4, null));
        this.hoja.mostrar("¿Borrar todos los chats?", linearLayout);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit confirmarBorrarTodo$lambda$41(PantallaChats pantallaChats) {
        try {
            pantallaChats.conversaciones.borrarTodo();
        } catch (Exception unused) {
        }
        pantallaChats.alBorrarActual.invoke();
        HojaInferior.cerrar$default(pantallaChats.hoja, false, 1, null);
        pantallaChats.refrescar();
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit confirmarBorrarTodo$lambda$42(PantallaChats pantallaChats, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaChats.dp(16.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit confirmarBorrarTodo$lambda$43(PantallaChats pantallaChats) {
        HojaInferior.cerrar$default(pantallaChats.hoja, false, 1, null);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit confirmarBorrarTodo$lambda$44(PantallaChats pantallaChats, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.topMargin = pantallaChats.dp(10.0f);
        return Unit.INSTANCE;
    }

    final int dp(float valor) {
        return TemaKt.dp(this.actividad, valor);
    }
}
