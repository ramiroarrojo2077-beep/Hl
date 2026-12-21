import pg from "pg";

export interface Idea {
  id: number;
  texto: string;
  nombre: string | null;
  creada: string;
}

export interface Almacen {
  agregar(idea: { texto: string; nombre: string | null }): Promise<void>;
  contar(): Promise<number>;
  listar(): Promise<Idea[]>;
  /** Fecha de la última idea (ISO) o null si no hay. */
  ultima(): Promise<string | null>;
}

export function crearAlmacenMemoria(): Almacen {
  const ideas: Idea[] = [];
  return {
    async agregar({ texto, nombre }) {
      ideas.push({ id: ideas.length + 1, texto, nombre, creada: new Date().toISOString() });
    },
    async contar() {
      return ideas.length;
    },
    async listar() {
      return ideas.map((i) => ({ ...i }));
    },
    async ultima() {
      return ideas.at(-1)?.creada ?? null;
    },
  };
}

export async function crearAlmacenPg(url: string): Promise<Almacen> {
  const pool = new pg.Pool({
    connectionString: url,
    // Render exige TLS para conexiones externas; las internas no lo usan.
    ssl: url.includes(".render.com") ? { rejectUnauthorized: false } : undefined,
    max: 5,
  });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ideas (
      id serial PRIMARY KEY,
      texto text NOT NULL,
      nombre text,
      creada timestamptz NOT NULL DEFAULT now()
    )`);
  return {
    async agregar({ texto, nombre }) {
      await pool.query("INSERT INTO ideas (texto, nombre) VALUES ($1, $2)", [texto, nombre]);
    },
    async contar() {
      const r = await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM ideas");
      return r.rows[0].n;
    },
    async listar() {
      const r = await pool.query<{ id: number; texto: string; nombre: string | null; creada: Date }>(
        "SELECT id, texto, nombre, creada FROM ideas ORDER BY id",
      );
      return r.rows.map((f) => ({ ...f, creada: f.creada.toISOString() }));
    },
    async ultima() {
      const r = await pool.query<{ u: Date | null }>("SELECT max(creada) AS u FROM ideas");
      return r.rows[0].u ? r.rows[0].u.toISOString() : null;
    },
  };
}
