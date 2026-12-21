// Dirección de la API. En local se usa el servidor de desarrollo (puerto 3001, o ?puerto=N).
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const puerto = new URLSearchParams(location.search).get("puerto") ?? "3001";
export const API_URL = local ? `http://${location.hostname}:${puerto}` : "https://ideas-navidad-api.onrender.com";
