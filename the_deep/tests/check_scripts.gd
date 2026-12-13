extends Node
## Prueba: carga y compila todos los scripts con los autoloads activos.

func _ready() -> void:
	var bad := 0
	for f in _list("res://scripts"):
		var s = load(f)
		if s == null or not (s as GDScript).can_instantiate():
			print("FALLA: ", f)
			bad += 1
	print("scripts revisados, fallas: ", bad)
	get_tree().quit(bad)


func _list(dir: String) -> Array:
	var out := []
	var d := DirAccess.open(dir)
	for sub in d.get_directories():
		out += _list(dir + "/" + sub)
	for f in d.get_files():
		if f.ends_with(".gd"):
			out.append(dir + "/" + f)
	return out
