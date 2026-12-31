/** Lo que se escribió en la barra: si parece una dirección se abre, si no se busca en Google. */
export function destino(texto: string): string {
  const t = texto.trim();
  if (/^https?:\/\/\S+$/i.test(t)) return t;
  if (/^[\p{L}\d-]+(\.[\p{L}\d-]+)*\.\p{L}{2,}(:\d+)?([/?#]\S*)?$/u.test(t)) return `https://${t}`;
  return `https://www.google.com/search?hl=es&q=${encodeURIComponent(t)}`;
}

/** Versión corta de una dirección para mostrar en la barra. */
export function mostrarUrl(url: string): string {
  try {
    const u = new URL(url);
    const q = u.searchParams.get("q");
    if (/(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname === "/search" && q) return q;
    return u.hostname.replace(/^(www|m)\./, "") + (u.pathname === "/" ? "" : decodeURI(u.pathname));
  } catch {
    return url;
  }
}
