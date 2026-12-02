import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

export type Db = pg.Pool;

export function abrirDb(url: string): Db {
  return new pg.Pool({ connectionString: url, max: 5 });
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const pastaMigracoes = path.join(aqui, "migrations");
/** Migrations do produto (login, tabela de assistentes): só no schema public, pelo produto.ts. */
export const pastaMigracoesProduto = path.join(aqui, "migrations-produto");

/**
 * Aplica os `.sql` de `migrations/` em ordem, uma vez cada. Sem ferramenta de
 * migração: são poucos arquivos e todos idempotentes.
 */
export async function migrar(db: Db, pasta = pastaMigracoes): Promise<string[]> {
  await db.query(
    "CREATE TABLE IF NOT EXISTS migracoes (nome TEXT PRIMARY KEY, aplicada_em TIMESTAMPTZ NOT NULL DEFAULT now())",
  );
  const feitas = new Set((await db.query<{ nome: string }>("SELECT nome FROM migracoes")).rows.map((r) => r.nome));
  const arquivos = (await readdir(pasta)).filter((f) => f.endsWith(".sql")).sort();
  const aplicadas: string[] = [];
  for (const nome of arquivos) {
    if (feitas.has(nome)) continue;
    const sql = await readFile(path.join(pasta, nome), "utf8");
    const c = await db.connect();
    try {
      await c.query("BEGIN");
      await c.query(sql);
      await c.query("INSERT INTO migracoes (nome) VALUES ($1)", [nome]);
      await c.query("COMMIT");
      aplicadas.push(nome);
    } catch (err) {
      await c.query("ROLLBACK");
      throw err;
    } finally {
      c.release();
    }
  }
  return aplicadas;
}

/** Scripts que desfazem uma migração (`<nome>.sql`, o mesmo nome da que desfazem). */
export const pastaDesfazer = path.join(aqui, "migrations-desfazer");

/**
 * Desfaz uma migração já aplicada: roda o script de `migrations-desfazer/` e tira a linha de
 * `migracoes`, na mesma transação. Só para as que têm script (a partir da 021).
 */
export async function desfazerMigracao(db: Db, nome: string, pasta = pastaDesfazer): Promise<boolean> {
  const sql = await readFile(path.join(pasta, nome), "utf8");
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const r = await c.query("DELETE FROM migracoes WHERE nome = $1", [nome]);
    if (!r.rowCount) {
      await c.query("ROLLBACK");
      return false;
    }
    await c.query(sql);
    await c.query("COMMIT");
    return true;
  } catch (err) {
    await c.query("ROLLBACK");
    throw err;
  } finally {
    c.release();
  }
}

export async function lerEstado(db: Db, chave: string): Promise<string | null> {
  const r = await db.query<{ valor: string }>("SELECT valor FROM estado WHERE chave = $1", [chave]);
  return r.rows[0]?.valor ?? null;
}

export async function gravarEstado(db: Db, chave: string, valor: string): Promise<void> {
  await db.query(
    "INSERT INTO estado (chave, valor) VALUES ($1, $2) ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor",
    [chave, valor],
  );
}
