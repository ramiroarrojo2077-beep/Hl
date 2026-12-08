// Motor nativo de RAMA AI: puente JNI sobre llama.cpp.
//
// Reemplaza al librama_llama.so de la 4.1.0 manteniendo sus firmas
// (nativeAbrir/nativeGenerar/…) y su comportamiento por defecto:
//   - mismo muestreo: top_k → penalties(64, 1.12) → top_p → temp → dist(semilla)
//   - flash attention AUTO, caché KV en Q8_0 (con respaldo a F16 sin FA)
//   - reutilización del prefijo ya evaluado en la caché KV entre mensajes
// y agrega lo que hacía falta para optimizar con datos:
//   - métricas reales por generación (tokens de prompt, reusados, ms, TTFT, tok/s)
//   - hilos separados para procesar el prompt y para generar
//   - n_batch/n_ubatch y tipo de caché KV configurables
//   - variantes de CPU (armv8.0 … armv9.2) elegidas en tiempo de ejecución: el
//     teléfono usa los kernels i8mm/SVE/SME si los tiene (la 4.1 sólo usaba dotprod
//     y no arrancaba en procesadores sin dotprod/fp16)
//   - guardar/cargar el prefijo (prompt de sistema) evaluado en disco

#include <jni.h>
#include <dlfcn.h>
#include <atomic>
#include <chrono>
#include <cstring>
#include <mutex>
#include <string>
#include <vector>

#include "llama.h"
#include "ggml-backend.h"
#include "mtmd.h"
#include "mtmd-helper.h"

#if defined(__ANDROID__)
#include <android/log.h>
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, "RamaMotor", __VA_ARGS__)
#else
#include <cstdio>
#define LOGI(...) do { fprintf(stderr, __VA_ARGS__); fputc('\n', stderr); } while (0)
#endif

namespace {

using reloj = std::chrono::steady_clock;

double ms_desde(reloj::time_point t0) {
    return std::chrono::duration<double, std::milli>(reloj::now() - t0).count();
}

struct Metricas {
    double carga_ms = 0;        // abrir modelo + contexto
    double prompt_tokens = 0;   // tokens del prompt
    double reusados = 0;        // tokens del prompt que ya estaban en la caché KV
    double prompt_ms = 0;       // tiempo evaluando el prompt (sólo lo no reusado)
    double gen_tokens = 0;      // tokens generados
    double gen_ms = 0;          // tiempo generando
    double ttft_ms = 0;         // desde que se llamó a generar hasta el primer token
    double ctx_usado = 0;       // posiciones ocupadas en la caché KV al terminar
    double total_ms = 0;
};

struct Motor {
    llama_model * modelo = nullptr;
    llama_context * ctx = nullptr;
    const llama_vocab * vocab = nullptr;
    std::vector<llama_token> en_cache;   // tokens que hoy están en la caché KV (secuencia 0)
    std::atomic<bool> cancelar{false};
    std::mutex uso;                      // generar/cerrar no se pisan
    int n_batch = 256;
    int hilos = 4;
    int hilos_batch = 4;
    std::string kv = "q8_0";
    bool flash = true;
    llama_adapter_lora * lora = nullptr;  // adaptador LoRA aplicado (archivo aparte; los pesos base no se tocan)
    mtmd_context * vision = nullptr;      // proyector de imágenes (mmproj) para RAMA VISIÓN
    Metricas m;
};

std::string g_dir_libs;
std::string g_variante;
bool g_iniciado = false;

// Carga del modelo: progreso visible (0..1, -1 = sin carga), cancelable desde Java, y el
// último error de llama.cpp para explicarle al usuario por qué no abrió.
std::atomic<float> g_progreso{-1.0f};
std::atomic<bool> g_cancelar_carga{false};
std::atomic<bool> g_repack{true};
std::mutex g_error_mutex;
std::string g_ultimo_error;

void anotar_error(const char * texto) {
    std::lock_guard<std::mutex> l(g_error_mutex);
    if (g_ultimo_error.size() > 1200) g_ultimo_error.erase(0, g_ultimo_error.size() - 600);
    g_ultimo_error += texto;
}

bool progreso_carga(float p, void *) {
    g_progreso.store(p);
    return !g_cancelar_carga.load();
}

std::string jstr(JNIEnv * env, jstring s) {
    if (!s) return {};
    // GetStringUTFChars devuelve "UTF-8 modificado"; para el texto usamos UTF-16 → UTF-8 propio.
    const jsize n = env->GetStringLength(s);
    const jchar * c = env->GetStringChars(s, nullptr);
    std::string out;
    out.reserve(n * 2);
    for (jsize i = 0; i < n; i++) {
        uint32_t cp = c[i];
        if (cp >= 0xD800 && cp <= 0xDBFF && i + 1 < n && c[i + 1] >= 0xDC00 && c[i + 1] <= 0xDFFF) {
            cp = 0x10000 + ((cp - 0xD800) << 10) + (c[i + 1] - 0xDC00);
            i++;
        }
        if (cp < 0x80) out += (char) cp;
        else if (cp < 0x800) { out += (char) (0xC0 | (cp >> 6)); out += (char) (0x80 | (cp & 0x3F)); }
        else if (cp < 0x10000) { out += (char) (0xE0 | (cp >> 12)); out += (char) (0x80 | ((cp >> 6) & 0x3F)); out += (char) (0x80 | (cp & 0x3F)); }
        else { out += (char) (0xF0 | (cp >> 18)); out += (char) (0x80 | ((cp >> 12) & 0x3F)); out += (char) (0x80 | ((cp >> 6) & 0x3F)); out += (char) (0x80 | (cp & 0x3F)); }
    }
    env->ReleaseStringChars(s, c);
    return out;
}

// UTF-8 → jstring vía UTF-16 (NewStringUTF rompe con emojis de 4 bytes).
jstring a_java(JNIEnv * env, const std::string & s) {
    std::vector<jchar> u;
    u.reserve(s.size());
    size_t i = 0;
    while (i < s.size()) {
        unsigned char b = s[i];
        uint32_t cp; int largo;
        if (b < 0x80) { cp = b; largo = 1; }
        else if ((b >> 5) == 0x6) { cp = b & 0x1F; largo = 2; }
        else if ((b >> 4) == 0xE) { cp = b & 0x0F; largo = 3; }
        else if ((b >> 3) == 0x1E) { cp = b & 0x07; largo = 4; }
        else { cp = 0xFFFD; largo = 1; }
        if (i + largo > s.size()) { cp = 0xFFFD; largo = 1; }
        for (int k = 1; k < largo; k++) cp = (cp << 6) | (s[i + k] & 0x3F);
        if (cp >= 0x10000) {
            cp -= 0x10000;
            u.push_back((jchar) (0xD800 + (cp >> 10)));
            u.push_back((jchar) (0xDC00 + (cp & 0x3FF)));
        } else {
            u.push_back((jchar) cp);
        }
        i += largo;
    }
    return env->NewString(u.data(), (jsize) u.size());
}

// Cuántos bytes del final de s forman una secuencia UTF-8 incompleta.
size_t utf8_incompleto(const std::string & s) {
    const size_t n = s.size();
    for (size_t k = 1; k <= 4 && k <= n; k++) {
        unsigned char b = s[n - k];
        if ((b & 0xC0) == 0x80) continue;               // byte de continuación
        int esperado = (b < 0x80) ? 1 : ((b >> 5) == 0x6) ? 2 : ((b >> 4) == 0xE) ? 3 : ((b >> 3) == 0x1E) ? 4 : 1;
        return esperado > (int) k ? k : 0;
    }
    return 0;
}

std::vector<llama_token> tokenizar(const llama_vocab * vocab, const std::string & texto) {
    int n = -llama_tokenize(vocab, texto.c_str(), (int32_t) texto.size(), nullptr, 0, true, true);
    std::vector<llama_token> t(n > 0 ? n : 0);
    if (n > 0) llama_tokenize(vocab, texto.c_str(), (int32_t) texto.size(), t.data(), n, true, true);
    return t;
}

std::string pieza(const llama_vocab * vocab, llama_token t) {
    char buf[256];
    int n = llama_token_to_piece(vocab, t, buf, sizeof(buf), 0, false);
    if (n < 0) {
        std::string g(-n, '\0');
        llama_token_to_piece(vocab, t, g.data(), -n, 0, false);
        return g;
    }
    return std::string(buf, n);
}

bool abortar(void * datos) {
    return static_cast<Motor *>(datos)->cancelar.load();
}

ggml_type tipo_kv(const std::string & s) {
    if (s == "f16") return GGML_TYPE_F16;
    if (s == "q4_0") return GGML_TYPE_Q4_0;
    return GGML_TYPE_Q8_0;
}

void directorio_propio() {
    Dl_info info{};
    if (dladdr((void *) &directorio_propio, &info) && info.dli_fname) {
        std::string p = info.dli_fname;
        auto barra = p.find_last_of('/');
        if (barra != std::string::npos) g_dir_libs = p.substr(0, barra);
    }
}

void registrar_log(ggml_log_level nivel, const char * texto, void *) {
    // Sólo advertencias y errores: el log informativo de llama.cpp es enorme y cuesta tiempo.
    if (nivel == GGML_LOG_LEVEL_ERROR) anotar_error(texto);
    if (nivel == GGML_LOG_LEVEL_WARN || nivel == GGML_LOG_LEVEL_ERROR) {
#if defined(__ANDROID__)
        __android_log_print(nivel == GGML_LOG_LEVEL_ERROR ? ANDROID_LOG_ERROR : ANDROID_LOG_WARN, "RamaMotor", "%s", texto);
#else
        fputs(texto, stderr);
#endif
    }
}

void iniciar_una_vez() {
    if (g_iniciado) return;
    g_iniciado = true;
    llama_log_set(registrar_log, nullptr);
    directorio_propio();
#ifdef GGML_BACKEND_DL
    // Carga la mejor variante de CPU para este procesador (puntaje por características).
    if (!g_dir_libs.empty()) ggml_backend_load_all_from_path(g_dir_libs.c_str());
    else ggml_backend_load_all();
#endif
    llama_backend_init();
    for (size_t i = 0; i < ggml_backend_reg_count(); i++) {
        ggml_backend_reg_t r = ggml_backend_reg_get(i);
        if (!g_variante.empty()) g_variante += ", ";
        g_variante += ggml_backend_reg_name(r);
    }
    LOGI("backends: %s · %s", g_variante.c_str(), llama_print_system_info());
}

Motor * abrir(const std::string & ruta, int n_ctx, int hilos, int hilos_batch, int n_batch, int n_ubatch,
              const std::string & kv, int flash, bool mlock) {
    iniciar_una_vez();
    auto t0 = reloj::now();
    { std::lock_guard<std::mutex> l(g_error_mutex); g_ultimo_error.clear(); }
    g_progreso.store(0.0f);
    llama_model_params mp = llama_model_default_params();
    mp.n_gpu_layers = 0;
    mp.load_mode = mlock ? LLAMA_LOAD_MODE_MMAP_MLOCK : LLAMA_LOAD_MODE_MMAP;
    // Reordenar pesos (repack) los copia a RAM: anula el mmap del modo ahorro.
    mp.use_extra_bufts = g_repack.load();
    mp.progress_callback = progreso_carga;
    mp.progress_callback_user_data = nullptr;
    llama_model * modelo = llama_model_load_from_file(ruta.c_str(), mp);
    if (!modelo) {
        if (g_cancelar_carga.load()) anotar_error("carga cancelada\n");
        g_progreso.store(-1.0f);
        return nullptr;
    }
    if (g_cancelar_carga.load()) { llama_model_free(modelo); anotar_error("carga cancelada\n"); g_progreso.store(-1.0f); return nullptr; }
    g_progreso.store(1.0f);

    auto * m = new Motor();
    m->modelo = modelo;
    m->vocab = llama_model_get_vocab(modelo);
    m->hilos = hilos > 0 ? hilos : 4;
    m->hilos_batch = hilos_batch > 0 ? hilos_batch : m->hilos;
    m->n_batch = n_batch > 0 ? n_batch : 256;
    m->kv = kv;

    for (int intento = 0; intento < 2 && !m->ctx; intento++) {
        llama_context_params cp = llama_context_default_params();
        cp.n_ctx = n_ctx > 0 ? n_ctx : 4096;
        cp.n_batch = m->n_batch;
        cp.n_ubatch = n_ubatch > 0 ? std::min(n_ubatch, m->n_batch) : m->n_batch;
        cp.n_seq_max = 1;
        cp.n_threads = m->hilos;
        cp.n_threads_batch = m->hilos_batch;
        cp.no_perf = false;
        cp.abort_callback = abortar;
        cp.abort_callback_data = m;
        if (intento == 0) {
            cp.flash_attn_type = flash < 0 ? LLAMA_FLASH_ATTN_TYPE_AUTO : (flash ? LLAMA_FLASH_ATTN_TYPE_ENABLED : LLAMA_FLASH_ATTN_TYPE_DISABLED);
            cp.type_k = tipo_kv(kv);
            cp.type_v = tipo_kv(kv);
        } else {
            // Respaldo (igual que la 4.1): sin flash attention la caché V cuantizada no está soportada.
            cp.flash_attn_type = LLAMA_FLASH_ATTN_TYPE_DISABLED;
            cp.type_k = GGML_TYPE_F16;
            cp.type_v = GGML_TYPE_F16;
            m->kv = "f16";
        }
        m->flash = cp.flash_attn_type != LLAMA_FLASH_ATTN_TYPE_DISABLED;
        m->ctx = llama_init_from_model(modelo, cp);
    }
    g_progreso.store(-1.0f);
    if (!m->ctx) {
        anotar_error("no se pudo crear el contexto (memoria para la caché)\n");
        llama_model_free(modelo);
        delete m;
        return nullptr;
    }
    m->m.carga_ms = ms_desde(t0);
    LOGI("modelo abierto en %.0f ms · ctx %d · hilos %d/%d · lote %d · kv %s", m->m.carga_ms, n_ctx, m->hilos, m->hilos_batch, m->n_batch, m->kv.c_str());
    return m;
}

// Deja en la caché KV exactamente `tokens`, reusando el prefijo común con lo
// que ya había. Devuelve la cantidad de tokens reusados, o -1 si falló.
int preparar_prompt(Motor * m, const std::vector<llama_token> & tokens) {
    size_t comun = 0;
    while (comun < m->en_cache.size() && comun < tokens.size() && m->en_cache[comun] == tokens[comun]) comun++;
    // Siempre reevaluamos al menos el último token para tener sus logits.
    if (comun == tokens.size() && comun > 0) comun--;
    llama_memory_t mem = llama_get_memory(m->ctx);
    if (comun < m->en_cache.size()) {
        if (!llama_memory_seq_rm(mem, 0, (llama_pos) comun, -1)) {
            llama_memory_clear(mem, true);
            comun = 0;
        }
        m->en_cache.resize(comun);
    }
    for (size_t i = comun; i < tokens.size();) {
        if (m->cancelar.load()) return -1;
        int n = (int) std::min<size_t>(m->n_batch, tokens.size() - i);
        llama_batch lote = llama_batch_get_one(const_cast<llama_token *>(tokens.data() + i), n);
        if (llama_decode(m->ctx, lote) != 0) return -1;
        m->en_cache.insert(m->en_cache.end(), tokens.begin() + i, tokens.begin() + i + n);
        i += n;
    }
    return (int) comun;
}

Motor * desde(jlong h) { return reinterpret_cast<Motor *>(h); }

} // namespace

extern "C" {

JNIEXPORT jstring JNICALL Java_ar_rama_ai_motor_Llama_nativeFaltantes(JNIEnv * env, jobject) {
    iniciar_una_vez();
    // Con variantes dinámicas siempre hay al menos la de armv8.0: sólo falla si no cargó ninguna CPU.
    bool hay_cpu = false;
    for (size_t i = 0; i < ggml_backend_dev_count(); i++) {
        if (ggml_backend_dev_type(ggml_backend_dev_get(i)) == GGML_BACKEND_DEVICE_TYPE_CPU) hay_cpu = true;
    }
    return a_java(env, hay_cpu ? "" : "un motor de CPU compatible");
}

JNIEXPORT void JNICALL Java_ar_rama_ai_motor_Llama_nativeIniciar(JNIEnv *, jobject) {
    iniciar_una_vez();
}

/** Progreso de la carga en curso (0..1), o -1 si no se está cargando nada. */
JNIEXPORT jfloat JNICALL Java_ar_rama_ai_motor_Llama_nativeProgresoCarga(JNIEnv *, jobject) {
    return g_progreso.load();
}

/** true: cancela la carga en curso y las que empiecen hasta que se llame con false. */
JNIEXPORT void JNICALL Java_ar_rama_ai_motor_Llama_nativeCancelarCarga(JNIEnv *, jobject, jboolean cancelar) {
    g_cancelar_carga.store(cancelar == JNI_TRUE);
}

JNIEXPORT void JNICALL Java_ar_rama_ai_motor_Llama_nativeRepack(JNIEnv *, jobject, jboolean si) {
    g_repack.store(si == JNI_TRUE);
}

JNIEXPORT jstring JNICALL Java_ar_rama_ai_motor_Llama_nativeUltimoError(JNIEnv * env, jobject) {
    std::lock_guard<std::mutex> l(g_error_mutex);
    return a_java(env, g_ultimo_error);
}

JNIEXPORT jstring JNICALL Java_ar_rama_ai_motor_Llama_nativeSistema(JNIEnv * env, jobject) {
    iniciar_una_vez();
    std::string s = "backends: " + g_variante + "\n" + llama_print_system_info();
    return a_java(env, s);
}

JNIEXPORT jlong JNICALL Java_ar_rama_ai_motor_Llama_nativeAbrir(JNIEnv * env, jobject, jstring ruta, jint n_ctx, jint hilos) {
    return reinterpret_cast<jlong>(abrir(jstr(env, ruta), n_ctx, hilos, hilos, 256, 256, "q8_0", -1, false));
}

JNIEXPORT jlong JNICALL Java_ar_rama_ai_motor_Llama_nativeAbrirConfig(JNIEnv * env, jobject, jstring ruta, jint n_ctx,
        jint hilos, jint hilos_batch, jint n_batch, jint n_ubatch, jstring kv, jint flash, jboolean mlock) {
    return reinterpret_cast<jlong>(abrir(jstr(env, ruta), n_ctx, hilos, hilos_batch, n_batch, n_ubatch, jstr(env, kv), flash, mlock));
}

JNIEXPORT void JNICALL Java_ar_rama_ai_motor_Llama_nativeHilos(JNIEnv *, jobject, jlong h, jint hilos, jint hilos_batch) {
    Motor * m = desde(h);
    if (!m) return;
    std::lock_guard<std::mutex> l(m->uso);
    m->hilos = hilos; m->hilos_batch = hilos_batch;
    llama_set_n_threads(m->ctx, hilos, hilos_batch);
}

JNIEXPORT void JNICALL Java_ar_rama_ai_motor_Llama_nativeCancelar(JNIEnv *, jobject, jlong h) {
    if (Motor * m = desde(h)) m->cancelar.store(true);
}

JNIEXPORT void JNICALL Java_ar_rama_ai_motor_Llama_nativeCerrar(JNIEnv *, jobject, jlong h) {
    Motor * m = desde(h);
    if (!m) return;
    m->cancelar.store(true);
    {
        std::lock_guard<std::mutex> l(m->uso);
        if (m->vision) { mtmd_free(m->vision); m->vision = nullptr; }
        llama_free(m->ctx);
        llama_model_free(m->modelo);
    }
    delete m;
}

JNIEXPORT jstring JNICALL Java_ar_rama_ai_motor_Llama_nativeFormatearChat(JNIEnv * env, jobject, jlong h,
        jobjectArray roles, jobjectArray contenidos, jboolean agregar) {
    Motor * m = desde(h);
    if (!m) return a_java(env, "");
    const char * plantilla = llama_model_chat_template(m->modelo, nullptr);
    if (!plantilla) return a_java(env, "");
    const jsize n = env->GetArrayLength(roles);
    std::vector<std::string> r(n), c(n);
    std::vector<llama_chat_message> msgs(n);
    for (jsize i = 0; i < n; i++) {
        auto jr = (jstring) env->GetObjectArrayElement(roles, i);
        auto jc = (jstring) env->GetObjectArrayElement(contenidos, i);
        r[i] = jstr(env, jr); c[i] = jstr(env, jc);
        env->DeleteLocalRef(jr); env->DeleteLocalRef(jc);
        msgs[i] = { r[i].c_str(), c[i].c_str() };
    }
    std::string buf(4096, '\0');
    int k = llama_chat_apply_template(plantilla, msgs.data(), n, agregar, buf.data(), (int32_t) buf.size());
    if (k > (int) buf.size()) {
        buf.resize(k);
        k = llama_chat_apply_template(plantilla, msgs.data(), n, agregar, buf.data(), (int32_t) buf.size());
    }
    if (k < 0) return a_java(env, "");
    buf.resize(k);
    return a_java(env, buf);
}

JNIEXPORT jstring JNICALL Java_ar_rama_ai_motor_Llama_nativeInfo(JNIEnv * env, jobject, jlong h) {
    Motor * m = desde(h);
    if (!m) return a_java(env, "");
    char desc[256];
    llama_model_desc(m->modelo, desc, sizeof(desc));
    char linea[512];
    snprintf(linea, sizeof(linea), "%s · %.2f GB · ctx %u · hilos %d/%d · lote %d · KV %s%s · %s",
             desc, llama_model_size(m->modelo) / 1e9, llama_n_ctx(m->ctx), m->hilos, m->hilos_batch,
             m->n_batch, m->kv.c_str(), m->flash ? " · FA" : "", g_variante.c_str());
    return a_java(env, linea);
}

// [carga_ms, prompt_tokens, reusados, prompt_ms, gen_tokens, gen_ms, ttft_ms, ctx_usado, total_ms]
// Aplica un adaptador LoRA (GGUF) sobre el modelo cargado. Los pesos originales no
// se modifican: el adaptador vive en su propio archivo y se puede quitar.
// Devuelve "" si salió bien o el motivo del error.
JNIEXPORT jstring JNICALL Java_ar_rama_ai_motor_Llama_nativeAplicarLora(JNIEnv * env, jobject, jlong h, jstring jruta, jfloat escala) {
    auto * m = reinterpret_cast<Motor *>(h);
    if (!m || !m->ctx) return env->NewStringUTF("no hay modelo abierto");
    std::lock_guard<std::mutex> lock(m->uso);
    const std::string ruta = jstr(env, jruta);
    llama_adapter_lora * a = llama_adapter_lora_init(m->modelo, ruta.c_str());
    if (!a) return env->NewStringUTF("el adaptador no es válido o no corresponde a este modelo");
    float esc = escala;
    if (llama_set_adapters_lora(m->ctx, &a, 1, &esc) != 0) {
        llama_adapter_lora_free(a);
        return env->NewStringUTF("el motor rechazó el adaptador");
    }
    if (m->lora) llama_adapter_lora_free(m->lora);
    m->lora = a;
    // Con otro adaptador la caché KV ya no corresponde.
    llama_memory_clear(llama_get_memory(m->ctx), true);
    m->en_cache.clear();
    return env->NewStringUTF("");
}

JNIEXPORT void JNICALL Java_ar_rama_ai_motor_Llama_nativeQuitarLora(JNIEnv *, jobject, jlong h) {
    auto * m = reinterpret_cast<Motor *>(h);
    if (!m || !m->ctx) return;
    std::lock_guard<std::mutex> lock(m->uso);
    llama_set_adapters_lora(m->ctx, nullptr, 0, nullptr);
    if (m->lora) { llama_adapter_lora_free(m->lora); m->lora = nullptr; }
    llama_memory_clear(llama_get_memory(m->ctx), true);
    m->en_cache.clear();
}

JNIEXPORT jdoubleArray JNICALL Java_ar_rama_ai_motor_Llama_nativeMetricas(JNIEnv * env, jobject, jlong h) {
    Motor * m = desde(h);
    double v[9] = {0};
    if (m) {
        v[0] = m->m.carga_ms; v[1] = m->m.prompt_tokens; v[2] = m->m.reusados; v[3] = m->m.prompt_ms;
        v[4] = m->m.gen_tokens; v[5] = m->m.gen_ms; v[6] = m->m.ttft_ms; v[7] = m->m.ctx_usado; v[8] = m->m.total_ms;
    }
    jdoubleArray a = env->NewDoubleArray(9);
    env->SetDoubleArrayRegion(a, 0, 9, v);
    return a;
}

JNIEXPORT jint JNICALL Java_ar_rama_ai_motor_Llama_nativeContarTokens(JNIEnv * env, jobject, jlong h, jstring texto) {
    Motor * m = desde(h);
    if (!m) return -1;
    return (jint) tokenizar(m->vocab, jstr(env, texto)).size();
}

JNIEXPORT jint JNICALL Java_ar_rama_ai_motor_Llama_nativeGenerar(JNIEnv * env, jobject, jlong h, jstring jprompt,
        jint max_tokens, jfloat temperatura, jfloat top_p, jint top_k, jlong semilla, jobject receptor) {
    Motor * m = desde(h);
    if (!m) return -1;
    std::lock_guard<std::mutex> l(m->uso);
    m->cancelar.store(false);
    auto t0 = reloj::now();
    m->m.prompt_tokens = m->m.reusados = m->m.prompt_ms = m->m.gen_tokens = m->m.gen_ms = m->m.ttft_ms = m->m.total_ms = 0;

    jclass clase = env->GetObjectClass(receptor);
    jmethodID on_token = env->GetMethodID(clase, "onToken", "(Ljava/lang/String;)Z");
    if (!on_token) return -1;

    std::vector<llama_token> tokens = tokenizar(m->vocab, jstr(env, jprompt));
    const int n_ctx = (int) llama_n_ctx(m->ctx);
    if (tokens.empty()) return 0;
    if ((int) tokens.size() >= n_ctx - 4) {
        // El llamador (Asistente.ajustarAlContexto) ya lo recorta; por las dudas nos quedamos con el final.
        tokens.erase(tokens.begin(), tokens.end() - (n_ctx / 2));
    }
    m->m.prompt_tokens = (double) tokens.size();

    auto tp = reloj::now();
    int reusados = preparar_prompt(m, tokens);
    if (reusados < 0) {
        llama_memory_clear(llama_get_memory(m->ctx), true);
        m->en_cache.clear();
        m->m.total_ms = ms_desde(t0);
        return m->cancelar.load() ? 0 : -1;
    }
    m->m.reusados = reusados;
    m->m.prompt_ms = ms_desde(tp);

    llama_sampler * smpl = llama_sampler_chain_init(llama_sampler_chain_default_params());
    if (top_k > 0) llama_sampler_chain_add(smpl, llama_sampler_init_top_k(top_k));
    llama_sampler_chain_add(smpl, llama_sampler_init_penalties(llama_vocab_n_tokens(m->vocab), 64, 1.12f, 0.0f, 0.0f));
    llama_sampler_chain_add(smpl, llama_sampler_init_top_p(top_p, 1));
    llama_sampler_chain_add(smpl, llama_sampler_init_temp(temperatura));
    llama_sampler_chain_add(smpl, llama_sampler_init_dist((uint32_t) semilla));

    std::string pendiente;
    int generados = 0;
    auto tg = reloj::now();
    bool seguir = true;
    while (seguir && generados < max_tokens) {
        if (m->cancelar.load()) break;
        if ((int) m->en_cache.size() >= n_ctx - 1) break;   // caché llena
        llama_token t = llama_sampler_sample(smpl, m->ctx, -1);
        if (generados == 0) m->m.ttft_ms = ms_desde(t0);
        if (llama_vocab_is_eog(m->vocab, t)) break;
        generados++;
        pendiente += pieza(m->vocab, t);
        size_t corte = pendiente.size() - utf8_incompleto(pendiente);
        if (corte > 0) {
            jstring js = a_java(env, pendiente.substr(0, corte));
            seguir = env->CallBooleanMethod(receptor, on_token, js);
            env->DeleteLocalRef(js);
            if (env->ExceptionCheck()) { env->ExceptionClear(); seguir = false; }
            pendiente.erase(0, corte);
        }
        if (!seguir || generados >= max_tokens) break;
        llama_batch lote = llama_batch_get_one(&t, 1);
        if (llama_decode(m->ctx, lote) != 0) break;
        m->en_cache.push_back(t);
    }
    if (!pendiente.empty() && seguir) {
        jstring js = a_java(env, pendiente);
        env->CallBooleanMethod(receptor, on_token, js);
        env->DeleteLocalRef(js);
        if (env->ExceptionCheck()) env->ExceptionClear();
    }
    llama_sampler_free(smpl);
    m->m.gen_tokens = generados;
    m->m.gen_ms = ms_desde(tg);
    m->m.total_ms = ms_desde(t0);
    m->m.ctx_usado = (double) m->en_cache.size();
    return generados;
}

// Guarda en disco el estado de la caché KV (p. ej. el prompt de sistema ya evaluado)
// junto con sus tokens, para no tener que recalcularlo la próxima vez que se abre el modelo.
JNIEXPORT jboolean JNICALL Java_ar_rama_ai_motor_Llama_nativeGuardarPrefijo(JNIEnv * env, jobject, jlong h, jstring ruta) {
    Motor * m = desde(h);
    if (!m || m->en_cache.empty()) return JNI_FALSE;
    std::lock_guard<std::mutex> l(m->uso);
    size_t n = llama_state_seq_save_file(m->ctx, jstr(env, ruta).c_str(), 0, m->en_cache.data(), m->en_cache.size());
    return n > 0 ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jint JNICALL Java_ar_rama_ai_motor_Llama_nativeCargarPrefijo(JNIEnv * env, jobject, jlong h, jstring ruta) {
    Motor * m = desde(h);
    if (!m) return -1;
    std::lock_guard<std::mutex> l(m->uso);
    std::vector<llama_token> t(llama_n_ctx(m->ctx));
    size_t leidos = 0;
    llama_memory_clear(llama_get_memory(m->ctx), true);
    size_t n = llama_state_seq_load_file(m->ctx, jstr(env, ruta).c_str(), 0, t.data(), t.size(), &leidos);
    if (n == 0) {
        llama_memory_clear(llama_get_memory(m->ctx), true);
        m->en_cache.clear();
        return -1;
    }
    t.resize(leidos);
    m->en_cache = t;
    return (jint) leidos;
}

// ---------------------------------------------------------------- visión (mtmd)
// Abre el proyector de imágenes (mmproj) para el modelo ya abierto. "" = ok, si no el motivo.
JNIEXPORT jstring JNICALL Java_ar_rama_ai_motor_Llama_nativeAbrirVision(JNIEnv * env, jobject, jlong h, jstring jruta, jint hilos) {
    Motor * m = desde(h);
    if (!m) return a_java(env, "no hay modelo abierto");
    std::lock_guard<std::mutex> l(m->uso);
    if (m->vision) return a_java(env, "");
    mtmd_context_params p = mtmd_context_params_default();
    p.use_gpu = false;
    p.print_timings = false;
    p.n_threads = hilos > 0 ? hilos : m->hilos_batch;
    p.warmup = false;
    // Tope de tokens por imagen: suficiente para leer texto, sin que tarde minutos en un teléfono.
    p.image_max_tokens = 768;
    m->vision = mtmd_init_from_file(jstr(env, jruta).c_str(), m->modelo, p);
    if (!m->vision) return a_java(env, "el proyector de imágenes no corresponde a este modelo o está dañado");
    if (!mtmd_support_vision(m->vision)) {
        mtmd_free(m->vision); m->vision = nullptr;
        return a_java(env, "este proyector no entiende imágenes");
    }
    return a_java(env, "");
}

JNIEXPORT jboolean JNICALL Java_ar_rama_ai_motor_Llama_nativeTieneVision(JNIEnv *, jobject, jlong h) {
    Motor * m = desde(h);
    return m && m->vision ? JNI_TRUE : JNI_FALSE;
}

// Genera a partir de un prompt con el marcador de imagen (mtmd_default_marker()) y la
// imagen en RGB24 (ancho × alto × 3 bytes, ya decodificada y rotada por la app).
// Devuelve los tokens generados, o un negativo si falló (-2 imagen, -3 evaluación).
JNIEXPORT jint JNICALL Java_ar_rama_ai_motor_Llama_nativeGenerarConImagen(JNIEnv * env, jobject, jlong h, jstring jprompt,
        jbyteArray jrgb, jint ancho, jint alto, jint max_tokens, jfloat temperatura, jfloat top_p, jint top_k, jlong semilla, jobject receptor) {
    Motor * m = desde(h);
    if (!m || !m->vision) return -1;
    std::lock_guard<std::mutex> l(m->uso);
    m->cancelar.store(false);
    auto t0 = reloj::now();
    m->m.prompt_tokens = m->m.reusados = m->m.prompt_ms = m->m.gen_tokens = m->m.gen_ms = m->m.ttft_ms = m->m.total_ms = 0;
    jclass clase = env->GetObjectClass(receptor);
    jmethodID on_token = env->GetMethodID(clase, "onToken", "(Ljava/lang/String;)Z");
    if (!on_token) return -1;
    const jsize n = env->GetArrayLength(jrgb);
    if (ancho <= 0 || alto <= 0 || n != (jsize) ancho * alto * 3) return -2;
    std::vector<unsigned char> rgb((size_t) n);
    env->GetByteArrayRegion(jrgb, 0, n, reinterpret_cast<jbyte *>(rgb.data()));
    mtmd_bitmap * bmp = mtmd_bitmap_init((uint32_t) ancho, (uint32_t) alto, rgb.data());
    if (!bmp) return -2;

    const std::string prompt = jstr(env, jprompt);
    mtmd_input_text texto{prompt.c_str(), prompt.size(), true, true};
    mtmd_input_chunks * trozos = mtmd_input_chunks_init();
    const mtmd_bitmap * bmps[1] = {bmp};
    int32_t r = mtmd_tokenize(m->vision, trozos, &texto, bmps, 1);
    mtmd_bitmap_free(bmp);
    if (r != 0) { mtmd_input_chunks_free(trozos); return -2; }
    m->m.prompt_tokens = (double) mtmd_helper_get_n_tokens(trozos);

    // La caché KV se usa entera para esta imagen.
    llama_memory_clear(llama_get_memory(m->ctx), true);
    m->en_cache.clear();
    const int n_ctx = (int) llama_n_ctx(m->ctx);
    if ((int) mtmd_helper_get_n_pos(trozos) >= n_ctx - 8) { mtmd_input_chunks_free(trozos); return -3; }
    auto tp = reloj::now();
    llama_pos n_pos = 0;
    r = mtmd_helper_eval_chunks(m->vision, m->ctx, trozos, 0, 0, m->n_batch, true, &n_pos);
    mtmd_input_chunks_free(trozos);
    m->m.prompt_ms = ms_desde(tp);
    if (r != 0 || m->cancelar.load()) {
        llama_memory_clear(llama_get_memory(m->ctx), true);
        m->m.total_ms = ms_desde(t0);
        return m->cancelar.load() ? 0 : -3;
    }

    llama_sampler * smpl = llama_sampler_chain_init(llama_sampler_chain_default_params());
    if (top_k > 0) llama_sampler_chain_add(smpl, llama_sampler_init_top_k(top_k));
    llama_sampler_chain_add(smpl, llama_sampler_init_penalties(llama_vocab_n_tokens(m->vocab), 64, 1.1f, 0.0f, 0.0f));
    llama_sampler_chain_add(smpl, llama_sampler_init_top_p(top_p, 1));
    llama_sampler_chain_add(smpl, llama_sampler_init_temp(temperatura));
    llama_sampler_chain_add(smpl, llama_sampler_init_dist((uint32_t) semilla));

    llama_batch lote = llama_batch_init(1, 0, 1);
    std::string pendiente;
    int generados = 0;
    auto tg = reloj::now();
    bool seguir = true;
    while (seguir && generados < max_tokens) {
        if (m->cancelar.load()) break;
        if (n_pos >= n_ctx - 1) break;
        llama_token t = llama_sampler_sample(smpl, m->ctx, -1);
        if (generados == 0) m->m.ttft_ms = ms_desde(t0);
        if (llama_vocab_is_eog(m->vocab, t)) break;
        generados++;
        pendiente += pieza(m->vocab, t);
        size_t corte = pendiente.size() - utf8_incompleto(pendiente);
        if (corte > 0) {
            jstring js = a_java(env, pendiente.substr(0, corte));
            seguir = env->CallBooleanMethod(receptor, on_token, js);
            env->DeleteLocalRef(js);
            if (env->ExceptionCheck()) { env->ExceptionClear(); seguir = false; }
            pendiente.erase(0, corte);
        }
        if (!seguir || generados >= max_tokens) break;
        lote.n_tokens = 1;
        lote.token[0] = t;
        lote.pos[0] = n_pos;
        lote.n_seq_id[0] = 1;
        lote.seq_id[0][0] = 0;
        lote.logits[0] = 1;
        if (llama_decode(m->ctx, lote) != 0) break;
        n_pos++;
    }
    if (!pendiente.empty() && seguir) {
        jstring js = a_java(env, pendiente);
        env->CallBooleanMethod(receptor, on_token, js);
        env->DeleteLocalRef(js);
        if (env->ExceptionCheck()) env->ExceptionClear();
    }
    llama_batch_free(lote);
    llama_sampler_free(smpl);
    // Lo que quedó en la caché no corresponde a tokens de texto conocidos: se vacía.
    llama_memory_clear(llama_get_memory(m->ctx), true);
    m->en_cache.clear();
    m->m.gen_tokens = generados;
    m->m.gen_ms = ms_desde(tg);
    m->m.total_ms = ms_desde(t0);
    m->m.ctx_usado = (double) n_pos;
    return generados;
}

JNIEXPORT jstring JNICALL Java_ar_rama_ai_motor_Llama_nativeMarcadorImagen(JNIEnv * env, jobject) {
    return a_java(env, mtmd_default_marker());
}

} // extern "C"

