// Rayos de luz que bajan desde la superficie: franjas inclinadas que se mecen despacio.
// Se cuantizan en celdas de 2 px y en tres niveles para mantener el aspecto pixel art.
shader_type canvas_item;
render_mode blend_add, unshaded;

uniform vec2 size = vec2(256.0, 256.0);
uniform float strength = 0.07;
uniform vec3 tint : source_color = vec3(0.75, 0.95, 1.0);

void fragment() {
	vec2 p = floor(UV * size / 2.0) * 2.0;
	float t = TIME;
	// coordenada a lo ancho del rayo (inclinado hacia la derecha al bajar)
	float s = p.x - p.y * 0.45;
	float sway = sin(t * 0.21) * 8.0 + sin(t * 0.13 + 1.7) * 5.0;
	float a = sin((s + sway) * 0.085 + sin(s * 0.013) * 1.5);
	float g = 0.5 + 0.5 * sin((s - sway * 0.5) * 0.029 + 1.3);
	float shaft = clamp((a - 0.5) / 0.35, 0.0, 1.0) * (0.35 + 0.65 * g);
	// los rayos se encienden y se apagan a lo largo de su recorrido
	float fade = 0.5 + 0.5 * sin(p.y * 0.015 + s * 0.006 + t * 0.27);
	float v = clamp(shaft * (0.3 + 0.7 * fade), 0.0, 1.0);
	v = floor(v * 3.0 + 0.35) / 3.0;
	COLOR = vec4(tint * v * strength, 1.0);
}
