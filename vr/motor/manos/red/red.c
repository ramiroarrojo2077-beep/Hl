// Corre la red propia que distingue palma de dorso. Convoluciones separables con SIMD, sin librerías.
// Se compila con ./compilar.sh; el resultado (red.wasm) está en el repositorio para no exigir clang.
#include <wasm_simd128.h>

extern unsigned char __heap_base;
static unsigned long tope = 0;

__attribute__((export_name("reservar"))) void *reservar(unsigned long bytes) {
  if (!tope) tope = ((unsigned long)&__heap_base + 15) & ~15ul;
  void *p = (void *)tope;
  tope = (tope + bytes + 15) & ~15ul;
  unsigned long paginas = (tope + 65535) >> 16, hay = __builtin_wasm_memory_size(0);
  if (paginas > hay) __builtin_wasm_memory_grow(0, paginas - hay);
  return p;
}

// Combina los canales de cada punto. Pesos en bloques de 8 salidas: [bloque][entrada][8], y después los sesgos.
static const float *puntual(const float *x, float *y, int n, int ce, int cs, const float *w) {
  const float *sesgo = w + ce * cs;
  for (int p = 0; p < n; p++, x += ce, y += cs) {
    const float *k = w;
    for (int b = 0; b < cs; b += 8) {
      v128_t s0 = wasm_v128_load(sesgo + b), s1 = wasm_v128_load(sesgo + b + 4);
      for (int e = 0; e < ce; e++, k += 8) {
        v128_t v = wasm_v128_load32_splat(x + e);
        s0 = wasm_f32x4_add(s0, wasm_f32x4_mul(v, wasm_v128_load(k)));
        s1 = wasm_f32x4_add(s1, wasm_f32x4_mul(v, wasm_v128_load(k + 4)));
      }
      wasm_v128_store(y + b, s0);
      wasm_v128_store(y + b + 4, s1);
    }
  }
  return sesgo + cs;
}

// 3x3 canal por canal, con relu. Pesos [9][canales] y sesgos.
static const float *profunda(const float *x, float *y, int l, int c, int paso, const float *w) {
  int m = (l + paso - 1) / paso;
  const float *sesgo = w + 9 * c;
  const v128_t cero = wasm_f32x4_splat(0);
  for (int i = 0; i < m; i++)
    for (int j = 0; j < m; j++, y += c) {
      for (int k = 0; k < c; k += 4) {
        v128_t s = wasm_v128_load(sesgo + k);
        for (int a = 0; a < 3; a++) {
          int f = i * paso + a - 1;
          if (f < 0 || f >= l) continue;
          for (int b = 0; b < 3; b++) {
            int g = j * paso + b - 1;
            if (g < 0 || g >= l) continue;
            s = wasm_f32x4_add(s, wasm_f32x4_mul(wasm_v128_load(x + (f * l + g) * c + k), wasm_v128_load(w + (a * 3 + b) * c + k)));
          }
        }
        wasm_v128_store(y + k, wasm_f32x4_max(s, cero));
      }
    }
  return sesgo + c;
}

/**
 * plan: [cantidad, (entrada, salida, paso) por capa]. La primera capa es una 3x3 común, que llega como puntual
 * sobre los 27 valores vecinos ya juntados. a y b: lugar de trabajo. Devuelve dónde quedó la salida.
 */
__attribute__((export_name("red"))) float *red(const int *plan, const float *w, const float *x, float *a, float *b, int l, int salidas) {
  const v128_t cero = wasm_f32x4_splat(0);
  int n = *plan++;
  const float *ent = x;
  int ce = 3;
  for (int q = 0; q < n; q++, plan += 3) {
    int cs = plan[1], paso = plan[2], m = (l + paso - 1) / paso;
    ce = plan[0];
    if (q == 0) {
      float *t = a;
      for (int i = 0; i < m; i++)
        for (int j = 0; j < m; j++)
          for (int f = i * paso - 1; f <= i * paso + 1; f++)
            for (int g = j * paso - 1; g <= j * paso + 1; g++)
              for (int k = 0; k < 3; k++) *t++ = f < 0 || g < 0 || f >= l || g >= l ? 0 : ent[(f * l + g) * 3 + k];
      w = puntual(a, b, m * m, 27, cs, w);
      for (int i = 0; i < m * m * cs; i += 4) wasm_v128_store(b + i, wasm_f32x4_max(wasm_v128_load(b + i), cero));
      ent = b;
    } else {
      // `a` guarda lo intermedio en su primera mitad y la salida en la segunda, así `ent` queda para el atajo.
      float *medio = a, *sal = a + m * m * ce;
      w = profunda(ent, medio, l, ce, paso, w);
      w = puntual(medio, sal, m * m, ce, cs, w);
      int atajo = paso == 1 && ce == cs;
      for (int i = 0; i < m * m * cs; i += 4) {
        v128_t v = wasm_v128_load(sal + i);
        if (atajo) v = wasm_f32x4_add(v, wasm_v128_load(ent + i));
        wasm_v128_store(b + i, wasm_f32x4_max(v, cero));
      }
      ent = b;
    }
    l = m;
    ce = cs;
  }
  // Promedio de toda la imagen y capa final.
  for (int k = 0; k < ce; k++) {
    float s = 0;
    for (int i = 0; i < l * l; i++) s += ent[i * ce + k];
    a[k] = s / (l * l);
  }
  for (int s = 0; s < salidas; s++) {
    float v = w[ce * salidas + s];
    for (int k = 0; k < ce; k++) v += a[k] * w[k * salidas + s];
    b[s] = v;
  }
  return b;
}
