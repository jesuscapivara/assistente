/**
 * Frota de números do Teo (Lucas, 29/11/2026; roadmap em docs/planos/ROADMAP-PLANOS-E-CANAL.md).
 *
 * Cada cliente ganha o grupo do Teo ("✨ Teo KoreOS · Nome") no WhatsApp dele. Quem cria é o número da própria pessoa,
 * que põe um número da frota dentro, promove a admin e manda a primeira mensagem: a iniciativa é
 * toda dela. Dali em diante o número do Teo escreve no grupo e a mensagem toca notificação (o
 * WhatsApp não notifica o que a própria conta manda). Os comandos da pessoa no grupo voltam pelo
 * processo dela, que trata o grupo como o chat consigo mesmo (TEO_GRUPO_JID, `jidsDoDono`).
 *
 * Por que frota e não um número só: a conexão não é oficial. Muitos clientes num número só é o
 * padrão que o WhatsApp bloqueia, e um bloqueio derrubaria todos. Aqui cada número atende poucos
 * clientes, aquece devagar, tem teto por hora, manda um de cada vez com intervalo, e quem cai tem
 * os grupos passados para outro número.
 */
import { randomBytes, randomInt } from "node:crypto";
import type { Assistente, EvolutionAdmin } from "./assistentes.js";
import type { Cofre } from "./cofre.js";
import type { Db } from "./db.js";
import { criarEvolution } from "./whatsapp/evolution.js";

export type EstadoDoNumero = "novo" | "pareando" | "conectado" | "caiu" | "aposentado";

export interface NumeroDaFrota {
  id: string;
  instancia: string;
  token: string;
  numero: string | null;
  apelido: string;
  estado: EstadoDoNumero;
  capacidade: number;
  conectado_em: Date | null;
  caiu_em: Date | null;
  criado_em: Date;
}

/** Mensagens por hora que um número manda, somando os clientes dele. */
export const TETO_NUMERO_HORA = 150;
/** Mensagens por hora para um cliente só (avisos e respostas). */
export const TETO_PESSOA_HORA = 30;
/** Depois de cair, quanto esperar a volta antes de passar os clientes para outro número. */
export const ESPERA_ANTES_DE_REMANEJAR_MIN = 10;

/**
 * Nome do grupo: "✨ Teo KoreOS · Lucas" (Lucas, 29/11/2026: o "🤖 Teo" ficou feio). O primeiro
 * nome da pessoa, com só a inicial maiúscula (há cadastro todo em maiúsculas).
 */
export function nomeDoGrupo(nomeDaPessoa: string): string {
  const primeiro = (nomeDaPessoa.trim().split(/\s+/)[0] ?? "").toLocaleLowerCase("pt-BR");
  const bonito = primeiro ? primeiro.charAt(0).toLocaleUpperCase("pt-BR") + primeiro.slice(1) : "";
  return bonito ? `✨ Teo KoreOS · ${bonito}`.slice(0, 100) : "✨ Teo KoreOS";
}
export const NOME_DO_PERFIL = "Teo · KoreOS";
const DESCRICAO_DO_GRUPO =
  "Seu Teo: aqui chegam os avisos que importam (quem respondeu, pessoa importante, golpe, reunião) e você responde ou pede por texto ou áudio. Pode pôr mais gente da sua confiança no grupo.";
/**
 * O primeiro "oi" que o número da pessoa manda no grupo. O processo dela trata o grupo como
 * chat do dono (o que ela escreve é comando): reiniciado entre o oi e o fim da montagem, leria
 * este oi como pedido. Quem recebe comando ignora este texto exato (`ehOiDoGrupo`).
 */
export const OI_DO_GRUPO = "Oi, Teo! 👋";

export function ehOiDoGrupo(texto: string): boolean {
  return texto.trim() === OI_DO_GRUPO;
}

const BOAS_VINDAS =
  "Oi! Eu sou o *Teo* 🤖\n\nDaqui para frente os seus avisos chegam aqui, com notificação: quem respondeu, pessoa importante escrevendo, golpe, reunião chegando.\n\nDois toques que ajudam:\n1. *Salve este número* nos seus contatos como Teo.\n2. *Fixe este grupo* no topo das conversas.\n\nPode me responder aqui mesmo, por texto ou áudio.";

/**
 * Quantos clientes o número aguenta hoje. Número novo aquece devagar, como o número de cada
 * pessoa (TEO_CONECTADO_EM): 5 nos 3 primeiros dias, 15 até o 7º, depois a capacidade cheia.
 */
export function capacidadeHoje(f: Pick<NumeroDaFrota, "capacidade" | "conectado_em">, agora = new Date()): number {
  if (!f.conectado_em) return 0;
  const dias = (agora.getTime() - new Date(f.conectado_em).getTime()) / 86400_000;
  if (dias < 3) return Math.min(5, f.capacidade);
  if (dias < 7) return Math.min(15, f.capacidade);
  return f.capacidade;
}

/** Normaliza para só dígitos com DDI (Brasil sem 55 ganha o 55). */
function soNumero(entrada: unknown): string | null {
  let d = String(entrada ?? "").replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d.length >= 12 && d.length <= 15 ? d : null;
}

export interface OpcoesFrota {
  db: Db;
  cofre: Cofre;
  evolutionUrl: string;
  admin: EvolutionAdmin | null;
  /** Onde a Evolution entrega os eventos de um número da frota (rede interna). */
  webhookDe(id: string): string;
  /** Tira o grupo da leitura das conversas no espaço da pessoa (não vira contato nem memória). */
  excluirDaLeitura(a: Assistente, grupoJid: string): Promise<void>;
  /** Reinicia o processo da pessoa, que passa a tratar o grupo como canal de comandos. */
  reiniciar(assistenteId: string): Promise<void>;
  /**
   * O que falta a pessoa fazer, para fechar as boas-vindas (ligar o agente de IA, no Solo e no Duo).
   * Sem isso, as boas-vindas não diziam o próximo passo, e 3 de 7 pareados nunca ligaram o agente.
   */
  proximoPasso?(assistenteId: string): Promise<string>;
  log: { info(o: object, m: string): void; warn(o: object, m: string): void };
  fetcher?: typeof fetch;
  /** Intervalo entre mensagens do mesmo número (ms). Nos testes, zero. */
  intervalo?: () => number;
  /** Espera entre tentativas (ms). Nos testes, nenhuma. */
  esperar?: (ms: number) => Promise<void>;
}

export function criarFrota(o: OpcoesFrota) {
  const { db } = o;
  const f = o.fetcher ?? fetch;
  const base = o.evolutionUrl.replace(/\/+$/, "");

  /** Chamada crua à Evolution com o token de uma instância (o cliente comum não tem as rotas de grupo). */
  async function chamar(token: string, caminho: string, corpo: unknown, timeoutMs = 60_000): Promise<unknown> {
    const r = await f(`${base}${caminho}`, {
      method: "POST",
      headers: { apikey: token, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const t = await r.text();
    if (!r.ok) throw new Error(`Evolution ${caminho}: ${r.status} ${t.slice(0, 200)}`);
    return t;
  }

  const esperar = o.esperar ?? ((ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)));

  /**
   * Logo depois de criar o grupo, o WhatsApp ainda não sabe quem está nele e o envio falha
   * ("you're not participating in that group"). Tenta 3 vezes, esperando 5, 15 e 30 s.
   */
  async function comPaciencia<T>(tarefa: () => Promise<T>): Promise<T> {
    let ultimo: unknown;
    for (const ms of [5000, 15000, 30000]) {
      await esperar(ms);
      try {
        return await tarefa();
      } catch (err) {
        ultimo = err;
      }
    }
    throw ultimo;
  }

  async function linha(id: string): Promise<NumeroDaFrota | null> {
    return (await db.query<NumeroDaFrota>("SELECT * FROM frota WHERE id = $1", [id])).rows[0] ?? null;
  }

  // Um envio de cada vez por número, com intervalo de 2 a 6 s: nada sai em rajada.
  const filas = new Map<string, Promise<unknown>>();
  function naFila<T>(numeroId: string, tarefa: () => Promise<T>): Promise<T> {
    const antes = filas.get(numeroId) ?? Promise.resolve();
    const p = antes.then(async () => {
      const r = await tarefa();
      const espera = o.intervalo ? o.intervalo() : 2000 + randomInt(4000);
      if (espera > 0) await new Promise((ok) => setTimeout(ok, espera));
      return r;
    });
    filas.set(
      numeroId,
      p.catch(() => undefined),
    );
    return p;
  }

  async function mandar(n: NumeroDaFrota, assistenteId: string | null, destino: string, texto: string, mencoes?: string[]): Promise<void> {
    const evo = criarEvolution(o.evolutionUrl, o.cofre.decifrar(n.token), o.fetcher);
    await naFila(n.id, () => evo.enviarTexto(destino, texto.slice(0, 4000), mencoes?.length ? { jids: mencoes } : undefined));
    await db.query("INSERT INTO frota_envios (frota_id, assistente_id) VALUES ($1, $2)", [n.id, assistenteId]);
  }

  /** Põe o número no grupo da pessoa como admin (pelo número dela). */
  async function entrarNoGrupo(tokenDaPessoa: string, grupo: string, n: NumeroDaFrota) {
    const jid = `${n.numero}@s.whatsapp.net`;
    // Pelo convite, não pelo "adicionar": com a privacidade de grupos do chip em "meus contatos",
    // o WhatsApp responde 200 ao adicionar e deixa o número de fora (primeiro chip, 29/11/2026).
    // A pessoa gera o link do grupo e o número do Teo entra por ele; já sendo membro, segue.
    const convite = String(await chamar(tokenDaPessoa, "/group/invitelink", { groupJid: grupo, reset: false }));
    const codigo = /chat\.whatsapp\.com\/([A-Za-z0-9]+)/.exec(convite)?.[1];
    if (!codigo) throw new Error("o WhatsApp não devolveu o convite do grupo");
    await chamar(o.cofre.decifrar(n.token), "/group/join", { code: codigo }).catch((err) =>
      o.log.info({ err: String(err).slice(0, 160) }, "frota: entrar pelo convite (provavelmente já está)"),
    );
    // O grupo guarda o membro pelo LID: o promote só pelo número responde "success" e não muda
    // nada (os três grupos de 29/11/2026). Lê o grupo, acha o Teo pelo PhoneNumber, promove pelo
    // LID e pelo número e confere; sem conseguir ler o grupo, fica a tentativa pelo número.
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const membro = await membroDoGrupo(tokenDaPessoa, grupo, n.numero ?? "");
      if (membro?.admin) return;
      const alvos = [...new Set([membro?.lid, jid].filter((x): x is string => Boolean(x)))];
      for (const alvo of alvos) {
        // A Evolution GO 0.7.x exige "Participants" com P maiúsculo (o KoreOS descobriu: minúsculo dá 400).
        await chamar(tokenDaPessoa, "/group/participant", { groupJid: grupo, action: "promote", Participants: [alvo] }).catch((err) =>
          o.log.warn({ err: String(err).slice(0, 200) }, "frota: promover a admin falhou"),
        );
      }
      if (!membro) return;
      await esperar(3000);
    }
    o.log.warn({ grupo: grupo.slice(-8) }, "frota: o Teo não ficou admin no grupo");
  }

  /**
   * O jid da pessoa como o grupo a endereça, para a menção: o LID quando o grupo informa, senão o
   * número. Lido uma vez por grupo pelo número da frota (que é membro) e guardado em memória.
   */
  const donos = new Map<string, string>();
  async function donoNoGrupo(n: NumeroDaFrota, grupo: string, numero: string): Promise<string> {
    const chave = `${grupo}|${numero}`;
    const guardado = donos.get(chave);
    if (guardado) return guardado;
    const membro = await membroDoGrupo(o.cofre.decifrar(n.token), grupo, numero);
    const jid = membro?.lid || `${numero}@s.whatsapp.net`;
    // Só guarda o que veio do grupo: sem ler, tenta de novo no próximo aviso.
    if (membro) donos.set(chave, jid);
    return jid;
  }

  /** Como o número aparece no grupo: o LID e se já é admin. Null se não der para ler. */
  async function membroDoGrupo(token: string, grupo: string, numero: string): Promise<{ lid: string | null; admin: boolean } | null> {
    try {
      const j = JSON.parse(String(await chamar(token, "/group/info", { groupJid: grupo }))) as Record<string, unknown>;
      const d = (j.data ?? j) as { Participants?: Array<Record<string, unknown>> };
      const p = (d.Participants ?? []).find((x) => [x.PhoneNumber, x.JID, x.LID].some((v) => String(v ?? "").startsWith(`${numero}@`)));
      if (!p) return { lid: null, admin: false };
      const lid = [p.LID, p.JID].map((v) => String(v ?? "")).find((v) => v.endsWith("@lid")) ?? null;
      return { lid, admin: Boolean(p.IsAdmin || p.IsSuperAdmin) };
    } catch {
      return null;
    }
  }

  const frota = {
    /**
     * Multi WhatsApp (F9): o número secundário da conta entra no grupo 🤖 Teo do principal, pelo
     * mesmo convite e promoção a admin do número da frota (`entrarNoGrupo`). `tokenPrincipal` já
     * decifrado; `secundario.token` cifrado, como na tabela. Devolve o LID dele no grupo (o
     * remetente das mensagens dele ali), ou null se o grupo não deixou ler.
     */
    async colocarNoGrupo(tokenPrincipal: string, grupo: string, secundario: { numero: string; token: string }): Promise<string | null> {
      await entrarNoGrupo(tokenPrincipal, grupo, { numero: secundario.numero, token: secundario.token } as NumeroDaFrota);
      return (await membroDoGrupo(tokenPrincipal, grupo, secundario.numero))?.lid ?? null;
    },

    /** Tira o número secundário do grupo (apagado ou desconectado). Falhar não impede o resto. */
    async tirarDoGrupo(tokenPrincipal: string, grupo: string, numero: string): Promise<void> {
      const membro = await membroDoGrupo(tokenPrincipal, grupo, numero);
      for (const alvo of [...new Set([membro?.lid, `${numero}@s.whatsapp.net`].filter((x): x is string => Boolean(x)))])
        await chamar(tokenPrincipal, "/group/participant", { groupJid: grupo, action: "remove", Participants: [alvo] }).catch(() => undefined);
    },

    /** Todos os números, com a carga e os envios (para o painel do admin). */
    async lista() {
      const r = await db.query<
        Omit<NumeroDaFrota, "token"> & { clientes: number; envios_hora: number; envios_dia: number; grupos_com_erro: number }
      >(
        `SELECT f.id, f.instancia, f.numero, f.apelido, f.estado, f.capacidade, f.conectado_em, f.caiu_em, f.criado_em,
                (SELECT count(*)::int FROM assistentes a WHERE a.frota_id = f.id) AS clientes,
                (SELECT count(*)::int FROM frota_envios e WHERE e.frota_id = f.id AND e.enviado_em > now() - interval '1 hour') AS envios_hora,
                (SELECT count(*)::int FROM frota_envios e WHERE e.frota_id = f.id AND e.enviado_em > now() - interval '1 day') AS envios_dia,
                (SELECT count(*)::int FROM assistentes a WHERE a.frota_id = f.id AND a.grupo_erro IS NOT NULL) AS grupos_com_erro
           FROM frota f WHERE f.estado <> 'aposentado' ORDER BY f.criado_em`,
      );
      return r.rows.map((x) => ({ ...x, capacidade_hoje: capacidadeHoje(x) }));
    },

    /** O número conectado com mais folga, fora `excluir`. Null: a frota está cheia ou fora do ar. */
    async escolher(excluir?: string | null): Promise<NumeroDaFrota | null> {
      const r = await db.query<NumeroDaFrota & { clientes: number }>(
        `SELECT f.*, (SELECT count(*)::int FROM assistentes a WHERE a.frota_id = f.id) AS clientes
           FROM frota f WHERE f.estado = 'conectado' AND f.numero IS NOT NULL AND ($1::text IS NULL OR f.id <> $1)`,
        [excluir ?? null],
      );
      const livres = r.rows.filter((n) => n.clientes < capacidadeHoje(n)).sort((a, b) => a.clientes / capacidadeHoje(a) - b.clientes / capacidadeHoje(b));
      return livres[0] ?? null;
    },

    /** Cadastra um número novo: cria a instância na Evolution e liga o webhook. Pareia depois. */
    async novo(apelido = ""): Promise<string> {
      if (!o.admin) throw new Error("a Evolution não está ligada no servidor");
      const id = `f${randomBytes(5).toString("hex")}`;
      const token = randomBytes(24).toString("base64url");
      const instancia = `frota_${id}`;
      await db.query("INSERT INTO frota (id, instancia, token, apelido) VALUES ($1, $2, $3, $4)", [id, instancia, o.cofre.cifrar(token), apelido.slice(0, 60)]);
      await o.admin.criarInstancia(instancia, token);
      await o.admin.conectar(token, o.webhookDe(id));
      return id;
    },

    /** Código de pareamento para digitar no celular do número (Aparelhos conectados › Conectar com número). */
    async parear(id: string, numero: string): Promise<string> {
      if (!o.admin) throw new Error("a Evolution não está ligada no servidor");
      const n = await linha(id);
      const fone = soNumero(numero);
      if (!n || !fone) throw new Error("número inválido");
      const codigo = await o.admin.parear(o.cofre.decifrar(n.token), fone);
      await db.query("UPDATE frota SET numero = $2, estado = 'pareando' WHERE id = $1", [id, fone]);
      return codigo;
    },

    /** QR code de pareamento (data URI), para ler com o celular do número. */
    async qr(id: string, numero: string): Promise<string> {
      if (!o.admin) throw new Error("a Evolution não está ligada no servidor");
      const n = await linha(id);
      const fone = soNumero(numero);
      if (!n || !fone) throw new Error("número inválido");
      await db.query("UPDATE frota SET numero = $2, estado = 'pareando' WHERE id = $1", [id, fone]);
      return o.admin.qr(o.cofre.decifrar(n.token));
    },

    /**
     * Confere cada número na Evolution. Conectou: entra na frota (com nome de perfil). Caiu:
     * espera a volta por uns minutos e depois passa os clientes para outro número.
     */
    async verificar(agora = new Date()): Promise<void> {
      if (!o.admin) return;
      const r = await db.query<NumeroDaFrota>("SELECT * FROM frota WHERE estado IN ('pareando', 'conectado', 'caiu')");
      for (const n of r.rows) {
        const token = o.cofre.decifrar(n.token);
        const s = await o.admin.status(token).catch(() => null);
        if (!s) continue;
        // Logado mas com a conexão caída (troca de versão da Evolution, rede): pede a reconexão.
        if (s.logado && !s.conectado) await o.admin.conectar(token, o.webhookDe(n.id)).catch(() => undefined);
        if (s.logado && n.estado !== "conectado") {
          await db.query("UPDATE frota SET estado = 'conectado', conectado_em = COALESCE(conectado_em, now()), caiu_em = NULL WHERE id = $1", [n.id]);
          // Nome que aparece no grupo para quem ainda não salvou o contato.
          await chamar(token, "/user/profileName", { name: NOME_DO_PERFIL }).catch((err) => o.log.warn({ err: String(err).slice(0, 200), numero: n.id }, "frota: nome do perfil falhou"));
          o.log.info({ numero: n.id }, "frota: número conectado");
        } else if (!s.logado && n.estado === "conectado") {
          await db.query("UPDATE frota SET estado = 'caiu', caiu_em = now() WHERE id = $1", [n.id]);
          o.log.warn({ numero: n.id }, "frota: número caiu");
        } else if (n.estado === "caiu" && n.caiu_em && agora.getTime() - new Date(n.caiu_em).getTime() > ESPERA_ANTES_DE_REMANEJAR_MIN * 60_000) {
          const clientes = await db.query<Assistente>("SELECT * FROM assistentes WHERE frota_id = $1", [n.id]);
          for (const a of clientes.rows) await frota.remanejar(a).catch((err) => o.log.warn({ err: String(err).slice(0, 200), assistente: a.id }, "frota: remanejar falhou"));
        }
      }
    },

    /**
     * Monta o grupo "🤖 Teo" de uma pessoa: o número DELA cria o grupo com o número do Teo,
     * promove a admin e manda o primeiro "oi"; o Teo responde com as boas-vindas.
     */
    async montarGrupo(a: Assistente & { frota_id?: string | null; grupo_teo?: string | null }): Promise<string> {
      if (!a.grupo_teo) {
        const n = (a.frota_id ? await linha(a.frota_id) : null) ?? (await frota.escolher());
        if (!n || n.estado !== "conectado" || !n.numero) throw new Error("nenhum número da frota disponível");
        const pessoa = criarEvolution(o.evolutionUrl, o.cofre.decifrar(a.token_instancia), o.fetcher);
        // Trava no banco: só quem marcar a tentativa cria o grupo. Duas chamadas juntas (dois
        // processos, ou o objeto lido antes de o grupo existir) criavam dois grupos 🤖 Teo.
        const vez = await db.query(
          `UPDATE assistentes SET grupo_tentado_em = now() WHERE id = $1 AND grupo_teo IS NULL
             AND (grupo_tentado_em IS NULL OR grupo_tentado_em < now() - interval '3 minutes') RETURNING id`,
          [a.id],
        );
        if (!vez.rowCount) {
          const ja = (await db.query<{ grupo_teo: string | null }>("SELECT grupo_teo FROM assistentes WHERE id = $1", [a.id])).rows[0];
          if (ja?.grupo_teo) return frota.concluirGrupo({ ...a, grupo_teo: ja.grupo_teo });
          throw new Error("o grupo já está sendo montado; tente de novo em alguns minutos");
        }
        const grupo = await pessoa.criarGrupo(nomeDoGrupo(a.nome), [`${n.numero}@s.whatsapp.net`]);
        // Gravado já: se algo abaixo falhar, a próxima rodada conclui sem criar um segundo grupo.
        await db.query("UPDATE assistentes SET frota_id = $2, grupo_teo = $3, grupo_erro = NULL WHERE id = $1 AND grupo_teo IS NULL", [a.id, n.id, grupo]);
        await o.excluirDaLeitura(a, grupo);
        a = { ...a, frota_id: n.id, grupo_teo: grupo };
      }
      return frota.concluirGrupo(a);
    },

    /**
     * O que vem depois de criar o grupo, cada etapa marcada: o Teo como admin, nome e descrição,
     * o "oi" da pessoa (uma vez só) e as boas-vindas do Teo. Uma rodada que falhou no meio é
     * concluída na seguinte sem repetir o que já saiu.
     */
    async concluirGrupo(a: Assistente & { frota_id?: string | null; grupo_teo?: string | null }): Promise<string> {
      // O banco manda: o objeto recebido pode ser de antes de o grupo existir.
      const etapas = (
        await db.query<{ grupo_teo: string | null; frota_id: string | null; grupo_oi_em: Date | null; grupo_pronto_em: Date | null }>(
          "SELECT grupo_teo, frota_id, grupo_oi_em, grupo_pronto_em FROM assistentes WHERE id = $1",
          [a.id],
        )
      ).rows[0];
      const grupo = etapas?.grupo_teo;
      if (!grupo || !etapas.frota_id) throw new Error("a pessoa ainda não tem o grupo");
      const n = await linha(etapas.frota_id);
      if (!n || n.estado !== "conectado" || !n.numero) throw new Error("o número do Teo desta pessoa está fora do ar");
      if (etapas?.grupo_pronto_em) return grupo;
      await db.query("UPDATE assistentes SET grupo_tentado_em = now() WHERE id = $1", [a.id]);
      const tokenDaPessoa = o.cofre.decifrar(a.token_instancia);
      const pessoa = criarEvolution(o.evolutionUrl, tokenDaPessoa, o.fetcher);
      await comPaciencia(() => entrarNoGrupo(tokenDaPessoa, grupo, n));
      await chamar(tokenDaPessoa, "/group/name", { groupJid: grupo, name: nomeDoGrupo(a.nome) }).catch(() => undefined);
      await chamar(tokenDaPessoa, "/group/description", { groupJid: grupo, description: DESCRICAO_DO_GRUPO }).catch(() => undefined);
      // A primeira mensagem é da pessoa: para o WhatsApp, foi ela quem procurou o Teo.
      if (!etapas?.grupo_oi_em) {
        await comPaciencia(() => pessoa.enviarTexto(grupo, OI_DO_GRUPO));
        await db.query("UPDATE assistentes SET grupo_oi_em = now() WHERE id = $1", [a.id]);
      }
      // Marcada antes de mandar, como o oi: cair entre o envio e o grupo_pronto_em mandava duas vezes.
      const vezDasBoasVindas = await db.query("UPDATE assistentes SET grupo_boas_vindas_em = now() WHERE id = $1 AND grupo_boas_vindas_em IS NULL RETURNING id", [a.id]);
      if (vezDasBoasVindas.rowCount) {
        const passo = (await o.proximoPasso?.(a.id).catch(() => "")) ?? "";
        await comPaciencia(() => mandar(n, a.id, grupo, passo ? `${BOAS_VINDAS}\n\n${passo}` : BOAS_VINDAS)).catch(async (err) => {
          // Não saiu: libera a marca para a próxima rodada tentar de novo.
          await db.query("UPDATE assistentes SET grupo_boas_vindas_em = NULL WHERE id = $1", [a.id]);
          throw err;
        });
      }
      await db.query("UPDATE assistentes SET grupo_pronto_em = now(), grupo_erro = NULL WHERE id = $1", [a.id]);
      await o.reiniciar(a.id);
      o.log.info({ assistente: a.id, numero: n.id }, "frota: grupo do Teo pronto");
      return grupo;
    },

    /**
     * Manda no grupo da pessoa pelo número dela na frota. False: sem grupo, número fora ou teto.
     * `mencionar`: marca a pessoa (aviso que pede ação), que toca mesmo com o grupo silenciado.
     */
    async enviar(assistenteId: string, texto: string, mencionar = false): Promise<boolean> {
      const r = await db.query<{ grupo_teo: string | null; frota_id: string | null; numero: string | null }>(
        "SELECT grupo_teo, frota_id, numero FROM assistentes WHERE id = $1",
        [assistenteId],
      );
      const a = r.rows[0];
      if (!a?.grupo_teo || !a.frota_id) return false;
      const n = await linha(a.frota_id);
      if (!n || n.estado !== "conectado") return false;
      const t = await db.query<{ numero: number; pessoa: number }>(
        `SELECT count(*) FILTER (WHERE frota_id = $1)::int AS numero, count(*) FILTER (WHERE assistente_id = $2)::int AS pessoa
           FROM frota_envios WHERE enviado_em > now() - interval '1 hour' AND (frota_id = $1 OR assistente_id = $2)`,
        [n.id, assistenteId],
      );
      if (t.rows[0].numero >= TETO_NUMERO_HORA || t.rows[0].pessoa >= TETO_PESSOA_HORA) {
        o.log.warn({ assistente: assistenteId, numero: n.id }, "frota: teto por hora, aviso vai por outro canal");
        return false;
      }
      const dono = mencionar && a.numero ? await donoNoGrupo(n, a.grupo_teo, a.numero) : null;
      await mandar(n, assistenteId, a.grupo_teo, dono ? `@${dono.split("@")[0]} ${texto}` : texto, dono ? [dono] : undefined);
      return true;
    },

    /** Passa o grupo da pessoa para outro número (o escolhido, ou o com mais folga). */
    async remanejar(a: Assistente & { frota_id?: string | null; grupo_teo?: string | null }, para?: string): Promise<string> {
      if (!a.grupo_teo) throw new Error("a pessoa ainda não tem o grupo");
      const novo = para ? await linha(para) : await frota.escolher(a.frota_id ?? null);
      if (!novo || novo.estado !== "conectado" || !novo.numero) throw new Error("nenhum número da frota disponível");
      if (novo.id === a.frota_id) return novo.id;
      const tokenDaPessoa = o.cofre.decifrar(a.token_instancia);
      await entrarNoGrupo(tokenDaPessoa, a.grupo_teo, novo);
      const antigo = a.frota_id ? await linha(a.frota_id) : null;
      if (antigo?.numero)
        await chamar(tokenDaPessoa, "/group/participant", { groupJid: a.grupo_teo, action: "remove", Participants: [`${antigo.numero}@s.whatsapp.net`] }).catch(() => undefined);
      await db.query("UPDATE assistentes SET frota_id = $2 WHERE id = $1", [a.id, novo.id]);
      await mandar(novo, a.id, a.grupo_teo, "Oi! Daqui para frente eu falo com você por este número. *Salve este contato* como Teo para não perder nenhum aviso.");
      o.log.info({ assistente: a.id, de: antigo?.id ?? null, para: novo.id }, "frota: cliente remanejado");
      return novo.id;
    },

    /** Tira o número da frota: os clientes vão para outros números e a instância sai. */
    async aposentar(id: string): Promise<{ remanejados: number; sem_lugar: number }> {
      const n = await linha(id);
      if (!n) throw new Error("número não encontrado");
      await db.query("UPDATE frota SET estado = 'aposentado' WHERE id = $1", [id]);
      const clientes = await db.query<Assistente>("SELECT * FROM assistentes WHERE frota_id = $1 AND grupo_teo IS NOT NULL", [id]);
      let remanejados = 0;
      for (const a of clientes.rows) {
        try {
          await frota.remanejar(a);
          remanejados++;
        } catch {
          /* sem lugar: fica sem número até entrar outro na frota */
        }
      }
      if (o.admin) await o.admin.sair(o.cofre.decifrar(n.token)).catch(() => undefined);
      return { remanejados, sem_lugar: clientes.rows.length - remanejados };
    },

    async mudarCapacidade(id: string, capacidade: number): Promise<void> {
      await db.query("UPDATE frota SET capacidade = $2 WHERE id = $1", [id, Math.max(1, Math.min(200, Math.round(capacidade)))]);
    },
  };
  return frota;
}

export type Frota = ReturnType<typeof criarFrota>;
