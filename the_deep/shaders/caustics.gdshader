// Cáusticas: reflejos de luz animados sobre el fondo, en celdas de 2 px.
shader_type canvas_item;
render_mode blend_add, unshaded;

uniform vec2 size = vec2(256.0, 256.0);
uniform float strength = 0.16;
uniform vec3 tint : source_color = vec3(0.55, 0.85, 0.95);

void fragment() {
	vec2 p = floor(UV * size / 2.0) * 2.0;
	float t = TIME * 0.55;
	float v = sin(p.x * 0.085 + t) + sin(p.y * 0.105 - t * 1.25) + sin((p.x + p.y) * 0.06 + t * 0.7) + sin((p.x - p.y) * 0.045 - t);
	float c = step(1.9, abs(v)) * 0.6 + step(2.6, abs(v)) * 0.4;
	COLOR = vec4(tint * c * strength, 1.0);
}
