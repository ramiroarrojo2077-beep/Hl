// Silueta para especies vistas pero no registradas en la ABYSSDEX.
shader_type canvas_item;
uniform vec4 color : source_color = vec4(0.1, 0.16, 0.26, 1.0);
void fragment() {
	vec4 c = texture(TEXTURE, UV);
	COLOR = vec4(color.rgb, c.a * color.a);
}
