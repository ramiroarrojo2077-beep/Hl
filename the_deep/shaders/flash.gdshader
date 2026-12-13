// Destello blanco para criaturas (al ser fotografiadas) y daño.
shader_type canvas_item;
uniform float amount = 0.0;
uniform vec3 flash_color : source_color = vec3(1.0);
void fragment() {
	vec4 c = texture(TEXTURE, UV);
	COLOR = vec4(mix(c.rgb, flash_color, amount), c.a);
}
