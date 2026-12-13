// Cáusticas: red de líneas de luz que ondulan sobre el fondo, en celdas de 2 px.
// Son los contornos de dos campos de ondas deformados; una máscara lenta los deja a trozos.
shader_type canvas_item;
render_mode blend_add, unshaded;

uniform vec2 size = vec2(256.0, 256.0);
uniform float strength = 0.16;
uniform vec3 tint : source_color = vec3(0.55, 0.85, 0.95);

void fragment() {
	vec2 p = floor(UV * size / 2.0) * 2.0;
	float t = TIME;
	vec2 w = p + vec2(sin(p.y * 0.05 + t * 0.6), sin(p.x * 0.045 - t * 0.5)) * 7.0;
	float a = sin(w.x * 0.075 + t * 0.4) + sin(w.y * 0.09 - t * 0.55);
	float b = sin((w.x + w.y) * 0.055 - t * 0.35) + sin((w.x - w.y) * 0.062 + t * 0.5);
	float la = step(abs(a), 0.17);
	float lb = step(abs(b), 0.17);
	float m = 0.5 + 0.5 * sin(p.x * 0.021 + t * 0.2) * sin(p.y * 0.027 - t * 0.15);
	float c = (la * 0.5 + lb * 0.5 + la * lb * 0.5) * step(0.38, m);
	COLOR = vec4(tint * c * strength, 1.0);
}
