/**
 * Administração do KoreOS Teo, na VM (dentro do container da API):
 *
 *   node dist/admin.js chave <email> [rótulo]       cria uma chave pessoal do MCP (mostra uma vez)
 *   node dist/admin.js env <email> < extras.json    grava as variáveis próprias do assistente
 *   node dist/admin.js assistente <email>           cria o registro do assistente (sem WhatsApp)
 *   node dist/admin.js avisos-whatsapp <número>     cria e pareia o WhatsApp de avisos da plataforma
 *                                                   (mostra o código para digitar no celular)
 *   node dist/admin.js avisos-whatsapp-status       diz se o número de avisos está conectado
 *
 * Mesmas variáveis do produto (DATABASE_URL, BETTER_AUTH_SECRET). Nada aqui imprime
 * segredo além da chave pedida.
 */
import { randomBytes } from "node:crypto";
import { criarAssistente, criarEvolutionAdmin, extrasPermitidos, assistenteDoUsuario, normalizarNumero, tokenMcpDe } from "./assistentes.js";
import { criarCentralDeAvisos } from "./central_avisos.js";
import { criarCofre } from "./cofre.js";
import { abrirDb } from "./db.js";
import { criarOAuth } from "./oauth.js";

const [comando, email, ...resto] = process.argv.slice(2);
const db = abrirDb(process.env.DATABASE_URL!);
const cofre = criarCofre(process.env.BETTER_AUTH_SECRET!);

async function usuario(e: string | undefined) {
  const r = await db.query<{ id: string; name: string }>(`SELECT id, name FROM "user" WHERE lower(email) = lower($1)`, [e ?? ""]);
  if (!r.rows[0]) throw new Error(`não há conta com o e-mail ${e}`);
  return r.rows[0];
}

async function lerEntrada(): Promise<string> {
  const partes: Buffer[] = [];
  for await (const p of process.stdin) partes.push(p as Buffer);
  return Buffer.concat(partes).toString("utf8");
}

try {
  if (comando === "assistente") {
    const u = await usuario(email);
    const a = await criarAssistente(db, cofre, u.id, u.name);
    console.log(JSON.stringify({ id: a.id, esquema: a.esquema, porta: a.porta, estado: a.estado }));
  } else if (comando === "chave") {
    const u = await usuario(email);
    const a = await assistenteDoUsuario(db, u.id);
    if (!a) throw new Error("essa conta ainda não tem assistente");
    console.log(await criarOAuth(db).criarChavePessoal(a.id, resto.join(" ") || "Chave pessoal"));
  } else if (comando === "env") {
    const u = await usuario(email);
    const a = await assistenteDoUsuario(db, u.id);
    if (!a) throw new Error("essa conta ainda não tem assistente");
    const extras = extrasPermitidos(JSON.parse(await lerEntrada()) as Record<string, unknown>);
    await db.query("UPDATE assistentes SET env_extra = $2, atualizado_em = now() WHERE id = $1", [a.id, cofre.cifrar(JSON.stringify(extras))]);
    console.log(`gravadas: ${Object.keys(extras).sort().join(" ")}`);
  } else if (comando === "avisos-whatsapp" || comando === "avisos-whatsapp-status") {
    const evo = criarEvolutionAdmin(process.env.EVOLUTION_API_URL ?? "http://evolution:8080", process.env.EVOLUTION_GLOBAL_API_KEY!);
    const central = criarCentralDeAvisos({
      db,
      cofre,
      urlPublica: process.env.URL_PUBLICA ?? "",
      evolutionUrl: process.env.EVOLUTION_API_URL ?? "http://evolution:8080",
      encaminhar: async () => {},
      log: { info: () => {}, warn: () => {} },
    });
    if (comando === "avisos-whatsapp-status") {
      const inst = await central.instancia();
      console.log(inst ? JSON.stringify({ numero: inst.numero, ...(await evo.status(inst.token)) }) : "sem número de avisos");
    } else {
      // "email" aqui é o número (o argumento na mesma posição).
      const numero = normalizarNumero(email);
      if (!numero) throw new Error("número inválido; use DDD e número");
      const atual = await central.instancia();
      const inst = atual ?? { nome: "teo-avisos", token: randomBytes(24).toString("hex"), numero };
      inst.numero = numero;
      await evo.criarInstancia(inst.nome, inst.token);
      const host = process.env.HOST_INTERNO ?? "api";
      const porta = process.env.PORT ?? "3100";
      await evo.conectar(inst.token, `http://${host}:${porta}/interno/avisos-whatsapp/${tokenMcpDe(cofre, "avisos-whatsapp")}`);
      const codigo = await evo.parear(inst.token, numero);
      await central.gravarInstancia(inst);
      console.log(`Digite no celular do número ${numero} (Aparelhos conectados › Conectar com número de telefone): ${codigo}`);
    }
  } else {
    console.log("uso: admin.js chave|env|assistente <email> · avisos-whatsapp <número> · avisos-whatsapp-status");
    process.exitCode = 1;
  }
} finally {
  await db.end();
}
