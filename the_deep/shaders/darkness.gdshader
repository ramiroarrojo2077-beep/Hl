// Oscuridad pixel art: bandas cuantizadas con tramado Bayer alrededor de las fuentes de luz.
shader_type canvas_item;
render_mode blend_premul_alpha, unshaded;

uniform vec2 screen_size = vec2(240.0, 160.0);
uniform float ambient = 1.0;
uniform vec4 lights[32];
uniform vec4 light_colors[32];
uniform int light_count = 0;
uniform vec3 dark_color : source_color = vec3(0.01, 0.02, 0.06);
uniform float bands = 4.0;

const float BAYER[16] = float[](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);

void fragment() {
	vec2 p = floor(UV * screen_size);
	float l = ambient;
	vec3 glow = vec3(0.0);
	for (int i = 0; i < 32; i++) {
		if (i >= light_count) break;
		vec4 L = lights[i];
		float d = distance(p + 0.5, L.xy) / max(L.z, 1.0);
		float a = clamp(1.0 - d, 0.0, 1.0);
		a = a * a * (3.0 - 2.0 * a) * L.w;
		l = max(l, a);
		glow += light_colors[i].rgb * a * light_colors[i].a;
	}
	int bi = int(mod(p.x, 4.0)) + int(mod(p.y, 4.0)) * 4;
	float th = (BAYER[bi] + 0.5) / 16.0;
	// las bandas se cuentan desde la luz ambiente: la penumbra general queda lisa y el tramado
	// sólo aparece en los degradados alrededor de las luces
	float span = max(1.0 - ambient, 0.001);
	float rel = clamp((l - ambient) / span, 0.0, 1.0);
	float lb = rel * bands;
	float base = floor(lb);
	float lq = ambient + span * clamp((base + step(th, lb - base)) / bands, 0.0, 1.0);
	lq = clamp(lq, 0.0, 1.0);
	float alpha = 1.0 - lq;
	// premultiplicado: oscuridad + un leve tinte aditivo del color de las luces
	vec3 g = floor(glow * 6.0) / 6.0 * 0.35;
	COLOR = vec4(dark_color * alpha + g * (1.0 - alpha * 0.5), alpha);
}
