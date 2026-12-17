/**
 * Ponto de entrada do KoreOS Teo, o produto (docs/planos/PLANO-PRODUTO-MULTI-TENANT.md).
 *
 * `index.ts` continua sendo o assistente de um dono só. Aqui sobe o que é do produto: o
 * login (F1) e, desde a F2, um assistente por pessoa, cada um num processo próprio que
 * roda o `index.ts` com o ambiente dela (ver `assistentes.ts`).
 */
import { numeroEmOutraConta, recompensarVencidas, registrarIndicado, registrarNumero, situacaoDaIndicacao } from "./indicacao.js";
import { gastoDesde, limitesDosDireitos, situacaoDoUso } from "./franquia.js";
import { ehPlano, ehRecurso, MAX_NUMEROS_POR_CONTA, PLANOS, RECURSOS, recursosDoCatalogo, type AjusteDeDireitos, type Plano } from "./planos.js";
import { randomBytes } from "node:crypto";
import { fromNodeHeaders } from "better-auth/node";
import { z } from "zod";
import {
  assistenteDoPerfil,
  criarPerfil,
  ErroDePerfil,
  assistenteDoUsuario,
  assistentesDoUsuario,
  limiteDeNumeros,
  numeroEmOutroPerfil,
  planoDosPerfis,
  criarAssistente,
  criarEvolutionAdmin,
  criarSupervisor,
  mudarEstado,
  normalizarNumero,
  apagarAssistente,
  tokenMcpDe,
  tokenPainelDe,
  webhookDe,
  urlDoAssistente,
  planoDoUsuario,
  type Assistente,
} from "./assistentes.js";
import { lembretesDoOnboarding, proximoPassoDoAgente } from "./onboarding.js";
import pg from "pg";
import { criarOAuth, ErroOAuth, metadadosDoRecurso, metadadosDoServidor } from "./oauth.js";
import { criarAuth } from "./auth.js";
import { criarCofre } from "./cofre.js";
import { abrirDb, migrar, pastaMigracoesProduto } from "./db.js";
import { emailPeloResend, semEmail } from "./email.js";
import { criarServidor, LIMITE_WEBHOOK } from "./server.js";
import { criarCentralDeAvisos } from "./central_avisos.js";
import { AsaasErro, criarCobranca, definirSegredoDoHash, numeroCanonico, TOLERANCIA_DIAS, TrocaEmAndamento, type PedidoDeAssinatura } from "./cobranca.js";
import { gravarVoz, lerVoz, VOZ_PADRAO } from "./voz.js";
import { criarFrota } from "./frota.js";
import { MODELO_TRANSCRICAO_NUVEM, transcrever } from "./transcricao.js";
import { criarTelegram } from "./telegram.js";
import { enderecoDeEntrada, tratarEmailRecebido, type EmailParaAssistente } from "./entrada_email.js";
import { timingSafeEqual } from "node:crypto";
import { gravarPastas, lerPastas, type Pastas } from "./arquivos_nuvem.js";
import { pararVigia, vigiasAbertos } from "./vigia.js";
import { configurarWebhook, webhookAtual } from "./webhook_saida.js";
import { buscarContatos, NOME_SQL, nomeDe } from "./repo.js";
import type { Db } from "./db.js";
import { funil, registrarEvento } from "./medicao.js";
import { ESCOPOS_GOOGLE_PRODUTO } from "./escopos_google.js";
import { consultarEventos, criarRegistro } from "./registro.js";
import { gravarJanela, janelaEmTexto, lerJanela, validarJanela } from "./janela_envio.js";
import { juntarRespostas } from "./perfis_juntar.js";
import { tratarMcpDaConta, type DepsAgregador } from "./mcp_conta.js";
import { PARECIDO, semelhanca, type DisparoFora } from "./anti_disparo.js";

const cfg = z
  .object({
    PORT: z.coerce.number().int().default(3100),
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    URL_PUBLICA: z.string().url(),
    CADASTRO_PERMITIDO: z.string().default(""),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_REMETENTE: z.string().default("KoreOS Teo <teo@mail.koreos.pro>"),
    // WhatsApp (F2/F3). Sem a chave global, a tela de conectar avisa que não está pronto.
    EVOLUTION_API_URL: z.string().url().default("http://evolution:8080"),
    EVOLUTION_GLOBAL_API_KEY: z.string().optional(),
    HOST_INTERNO: z.string().default("api"),
    // App OAuth do Google da plataforma (agenda e Gmail de cada pessoa). Sem ele, o card some.
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    // App da Microsoft (o mesmo do KoreOS): Outlook, Contatos, OneDrive e To Do.
    MICROSOFT_CLIENT_ID: z.string().optional(),
    MICROSOFT_CLIENT_SECRET: z.string().optional(),
    MICROSOFT_TENANT_ID: z.string().default("common"),
    // Central de avisos: o bot do Teo no Telegram (token e @nome) e as chaves VAPID da
    // notificação do site. Sem eles, o canal some da tela.
    TEO_TELEGRAM_BOT_TOKEN: z.string().optional(),
    TEO_TELEGRAM_BOT: z.string().optional(),
    VAPID_PUBLICA: z.string().optional(),
    VAPID_PRIVADA: z.string().optional(),
    VAPID_CONTATO: z.string().default("mailto:teo@mail.koreos.pro"),
    // Cobrança (Asaas do KoreOS). Desligada (TEO_COBRANCA=0, o padrão do beta), todo mundo usa.
    ASAAS_API_KEY: z.string().optional(),
    ASAAS_API_URL: z.string().url().default("https://api.asaas.com/v3"),
    // Mínimo de 32 (auditoria de 13/12/2026): token curto deixava forjar evento de pagamento.
    ASAAS_WEBHOOK_TOKEN: z.string().min(32).optional(),
    // Desafio de domínio do diretório de plugins da OpenAI (o token vem no painel deles na hora de enviar).
    OPENAI_APPS_CHALLENGE: z.string().optional(),
    TEO_PRECO_CENTAVOS: z.coerce.number().int().min(100).default(3900),
    // Sem teste grátis (decisão do Lucas): paga para usar, com garantia de reembolso.
    TEO_TESTE_DIAS: z.coerce.number().int().min(0).default(0),
    TEO_GARANTIA_DIAS: z.coerce.number().int().min(0).default(7),
    // Chat da equipe no Telegram (o mesmo dos avisos de deploy do KoreOS): estorno manual.
    TEO_EQUIPE_CHAT_ID: z.string().optional(),
    TEO_COBRANCA: z.enum(["0", "1"]).default("0"),
    // Vagas da turma (cobranca.ts); vazio ou 0, sem limite.
    TEO_VAGAS: z.coerce.number().int().min(0).default(0),
    TEO_VAGAS_FORA: z.string().default(""),
    // GA4 e pixel da Meta do site (medicao.ts): sem o id, o site não carrega nada de terceiros. Só
    // carregam depois do aceite da pessoa no aviso de cookies.
    TEO_GA_ID: z.string().regex(/^G-[A-Z0-9]{4,16}$/).optional(),
    TEO_META_PIXEL_ID: z.string().regex(/^\d{6,20}$/).optional(),
    // E-mail por encaminhamento: o webhook "email.received" do Resend chama
    // /api/teo/resend/entrada/<TEO_EMAIL_ENTRADA_TOKEN>. Sem o token, a entrada fica desligada.
    TEO_EMAIL_ENTRADA_TOKEN: z.string().min(24).optional(),
    TEO_EMAIL_ENTRADA_DOMINIO: z.string().default("mail.koreos.pro"),
    // A RESEND_API_KEY só envia; ler o e-mail recebido pede uma chave com acesso total.
    TEO_RESEND_LEITURA_KEY: z.string().optional(),
    // Leitura dos assinantes pelo admin do KoreOS (aba Teo), servidor a servidor. Sem ela, a rota some.
    TEO_ADMIN_TOKEN: z.string().min(32).optional(),
    // Registro (registro.ts): pasta dos arquivos do dia (o compose monta ./logs aqui; o backup leva
    // ao bucket) e o Teo que recebe os alertas (o id do assistente do Lucas). Sem o id, os alertas
    // vão ao chat da equipe no Telegram.
    LOG_PASTA: z.string().optional(),
    TEO_ALERTAS_ASSISTENTE: z.string().regex(/^[0-9a-f]{12}$/).optional(),
  })
  .parse(Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== "")));

const db = abrirDb(cfg.DATABASE_URL);
const aplicadas = await migrar(db, pastaMigracoesProduto);
const cofre = criarCofre(cfg.BETTER_AUTH_SECRET);

// Registro e alertas (registro.ts): tudo que o produto e os assistentes escrevem no log passa por
// aqui. O alerta vai ao Teo do Lucas pela central (montada mais abaixo) ou, sem ele, à equipe.
const registro = criarRegistro({
  db,
  pasta: cfg.LOG_PASTA,
  nomeDe: async (id) => {
    const r = await db.query<{ nome: string; perfil_nome: string; perfis: number }>(
      "SELECT nome, perfil_nome, (SELECT count(*)::int FROM assistentes x WHERE x.user_id = a.user_id) AS perfis FROM assistentes a WHERE id = $1",
      [id],
    );
    const l = r.rows[0];
    if (!l) return null;
    const primeiro = l.nome.split(/\s+/)[0] ?? l.nome;
    // Com mais de um número na conta, o alerta diz de qual perfil veio ("Heber · Empresa").
    return l.perfis > 1 ? `${primeiro} · ${l.perfil_nome}` : primeiro;
  },
  alertar: async (texto) => {
    const canais = cfg.TEO_ALERTAS_ASSISTENTE ? await central.entregar(cfg.TEO_ALERTAS_ASSISTENTE, { texto }).catch(() => []) : [];
    if (!canais.length && cfg.TEO_TELEGRAM_BOT_TOKEN && cfg.TEO_EQUIPE_CHAT_ID) await criarTelegram(cfg.TEO_TELEGRAM_BOT_TOKEN, cfg.TEO_EQUIPE_CHAT_ID).enviarTexto(texto);
  },
});
const lerLogDoProduto = registro.leitor();
const pararRegistro = registro.iniciar();
const origem = new URL(cfg.URL_PUBLICA).origin;

const convidados = cfg.CADASTRO_PERMITIDO.split(",").filter((s) => s.trim());
const cobrancaLigada = cfg.TEO_COBRANCA === "1" && Boolean(cfg.ASAAS_API_KEY);

const auth = criarAuth({
  db,
  segredo: cfg.BETTER_AUTH_SECRET,
  urlPublica: cfg.URL_PUBLICA,
  cadastroPermitido: convidados,
  // Com a cobrança ligada, qualquer um cria a conta: quem não assina não tem o assistente rodando.
  cadastroAberto: cobrancaLigada,
  enviarEmail: cfg.RESEND_API_KEY ? emailPeloResend(cfg.RESEND_API_KEY, cfg.EMAIL_REMETENTE) : semEmail,
  log: { warn: (o, m) => app.log.warn(o, m), error: (o, m) => app.log.error(o, m) },
});

// O webhook do produto não tem uso: cada assistente recebe o seu na porta dele.
const app = criarServidor({
  webhookToken: crypto.randomUUID() + crypto.randomUUID(),
  aoEvento: async () => {},
  auth: { handler: auth.handler, urlPublica: cfg.URL_PUBLICA },
  logStream: {
    write(linha: string) {
      process.stdout.write(linha);
      lerLogDoProduto(linha);
    },
  },
});

const evolution = cfg.EVOLUTION_GLOBAL_API_KEY ? criarEvolutionAdmin(cfg.EVOLUTION_API_URL, cfg.EVOLUTION_GLOBAL_API_KEY) : null;
const supervisor = criarSupervisor({
  db,
  cofre,
  urlDoBanco: cfg.DATABASE_URL,
  evolutionUrl: cfg.EVOLUTION_API_URL,
  hostInterno: cfg.HOST_INTERNO,
  apps: {
    google: cfg.GOOGLE_CLIENT_ID && cfg.GOOGLE_CLIENT_SECRET ? { clientId: cfg.GOOGLE_CLIENT_ID, clientSecret: cfg.GOOGLE_CLIENT_SECRET } : undefined,
    microsoft:
      cfg.MICROSOFT_CLIENT_ID && cfg.MICROSOFT_CLIENT_SECRET
        ? { clientId: cfg.MICROSOFT_CLIENT_ID, clientSecret: cfg.MICROSOFT_CLIENT_SECRET, tenant: cfg.MICROSOFT_TENANT_ID }
        : undefined,
  },
  log: { info: (o, m) => app.log.info(o, m), warn: (o, m) => app.log.warn(o, m), error: (o, m) => app.log.error(o, m) },
  registro,
});

// ─── Rotas do app (/api/teo/*): sessão do Better Auth e, no POST, a origem do Teo ───

async function usuarioDa(req: { headers: Record<string, unknown> }) {
  const s = await auth.api.getSession({ headers: fromNodeHeaders(req.headers as never) }).catch(() => null);
  return s?.user ?? null;
}

/**
 * O que dizer à pessoa quando o Asaas falha numa troca: a recusa (4xx, como cartão negado) vai com a
 * descrição do Asaas; o resto (rede, banco, erro nosso) fica no log e a tela diz só para tentar de novo.
 */
function erroDeCobranca(err: unknown, prefixo: string) {
  const recusa = err instanceof AsaasErro && err.status >= 400 && err.status < 500;
  return {
    ok: false as const,
    status: 502,
    code: "ASAAS_RECUSOU",
    message: recusa ? `${prefixo}: ${String(err.descricao).slice(0, 160)}` : `${prefixo} agora. Tente de novo em instantes.`,
  };
}

/** Comparação de segredo em tempo constante (o `!==` vaza pelo tempo quanto do token acertou). */
function mesmoSegredo(recebido: unknown, esperado: string): boolean {
  const a = Buffer.from(String(recebido ?? ""));
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** POST só da própria página do Teo: o cookie sozinho não basta (CSRF). */
function origemConfere(req: { headers: Record<string, unknown> }): boolean {
  return String(req.headers.origin ?? "") === origem;
}

function publico(a: Assistente | null, extra: Record<string, unknown> = {}) {
  if (!a) return { estado: "nenhum", whatsappPronto: Boolean(evolution), ...extra };
  // Sem o endereço do painel antigo: ele levava o mesmo token das rotas /app/* do processo.
  return { estado: a.estado, numero: a.numero, whatsappPronto: Boolean(evolution), ...extra };
}

/** Pareando: pergunta à Evolution se o código já foi digitado no celular. Devolve o estado atual. */
async function conferirPareamento(a: Assistente, userId: string): Promise<Assistente> {
  if (a.estado !== "pareando" || !evolution) return a;
  const s = await evolution.status(cofre.decifrar(a.token_instancia)).catch(() => null);
  if (!s?.logado) return a;
  await mudarEstado(db, a.id, "conectado");
  // O número que conectou, lido na Evolution: no QR sem número digitado é a única fonte, e no QR com
  // número confere o digitado na hora, sem esperar a primeira mensagem do dono. O 9º dígito vem e vai
  // entre o WhatsApp e o cadastro: mesmo DDI+DDD e mesmos 8 finais é o mesmo número.
  const real = await evolution.numeroDaInstancia(a.instancia).catch(() => null);
  if (real) {
    const mesmo = a.numero && a.numero.slice(0, 4) === real.slice(0, 4) && a.numero.slice(-8) === real.slice(-8);
    await aplicarNumeroReal({ ...a, estado: "conectado" }, mesmo ? a.numero! : real);
    return (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [a.id])).rows[0] ?? { ...a, estado: "conectado" };
  }
  // Pareado por código: o código só funciona no celular daquele número, então ele está comprovado.
  if (a.numero && (a as Assistente & { pareado_por_codigo?: boolean }).pareado_por_codigo) await registrarNumero(db, userId, a.numero).catch(() => undefined);
  return { ...a, estado: "conectado" };
}

/** Um perfil como a tela vê (nunca tokens nem o schema). */
function perfilPublico(a: Assistente) {
  return { id: a.id, nome: a.perfil_nome, letra: a.perfil_letra, cor: a.perfil_cor, estado: a.estado, numero: a.numero, principal: a.principal };
}

// O WhatsApp da sessão (o perfil escolhido, ou o principal) e, desde a F5, todos os números da conta.
app.get("/api/teo/assistente", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  reply.header("Cache-Control", "no-store");
  const perfis = await Promise.all((await assistentesDoUsuario(db, user.id)).map((p) => conferirPareamento(p, user.id)));
  const escolhido = await perfilDaSessao(req, user.id);
  const a = escolhido ? (perfis.find((p) => p.id === escolhido.id) ?? escolhido) : null;
  const limite = await limiteDeNumeros(db, user.id).catch(() => 1);
  return publico(a, { perfil: a ? a.id : null, perfis: perfis.map(perfilPublico), limite, podeAdicionar: perfis.length < limite });
});

// Um número novo na conta (o da empresa, por exemplo). Nasce "novo": pareia depois em /conectar com o perfil.
app.post<{ Body: { nome?: string } }>("/api/teo/perfis", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const limite = await limiteDeNumeros(db, user.id);
  // Vagas da VM contam números (cobranca.vagasRestantes): o número novo também precisa de uma.
  const restantes = await cobranca.vagasRestantes(user.id);
  const meus = (await assistentesDoUsuario(db, user.id)).filter((p) => p.estado === "pareando" || p.estado === "conectado").length;
  if (restantes !== null && restantes < meus + 1) return reply.code(503).send({ erro: "Estamos sem vagas para números novos agora. Tente de novo em alguns dias." });
  try {
    const p = await criarPerfil(db, cofre, user.id, { nome: String(req.body?.nome ?? ""), limite });
    req.log.info({ assistente: p.id }, "perfil criado");
    return perfilPublico(p);
  } catch (err) {
    if (err instanceof ErroDePerfil) {
      // Sem espaço no plano: a tela mostra a oferta do Duo ou do número extra.
      if (err.codigo === "LIMITE") return reply.code(402).send({ erro: err.message, codigo: err.codigo, limite });
      return reply.code(400).send({ erro: err.message, codigo: err.codigo });
    }
    throw err;
  }
});

app.post<{ Body: { numero?: string; perfil?: string } }>("/api/teo/assistente/conectar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  if (!evolution) return reply.code(503).send({ erro: "A conexão com o WhatsApp ainda não está ligada no servidor." });
  // Sem acesso, o processo não sobe, e o histórico que o WhatsApp manda no minuto do pareamento batia
  // numa porta fechada: quem pagava depois começava sem conversa antiga. Primeiro o acesso.
  if (!(await cobranca.temAcesso(user.id)))
    return reply.code(402).send({ erro: "Assine primeiro: o seu histórico chega no minuto em que o WhatsApp conecta, e o Teo precisa estar ligado para guardá-lo." });
  const numero = normalizarNumero(req.body?.numero);
  if (!numero) return reply.code(400).send({ erro: "Número inválido. Use DDD e número, como 51 99999-0000." });
  // Um WhatsApp, uma conta: o número ligado a outra conta não conecta (e a indicação vale uma vez por número).
  if (await numeroEmOutraConta(db, user.id, numero)) return reply.code(409).send({ erro: "Este WhatsApp já está ligado a outra conta do Teo. Entre por ela, ou desconecte o WhatsApp lá antes." });
  // Multi WhatsApp (F5): com `perfil`, o número vai para aquele perfil da conta (criado em /api/teo/perfis);
  // sem ele, o principal, como sempre. assistenteDoPerfil confere o dono: perfil de outra conta é 404.
  const pedido = typeof req.body?.perfil === "string" && req.body.perfil ? req.body.perfil : null;
  const existente = pedido ? await assistenteDoPerfil(db, user.id, pedido) : await assistenteDoUsuario(db, user.id);
  if (pedido && !existente) return reply.code(404).send({ erro: "Perfil não encontrado." });
  // O mesmo número em outro perfil desta conta seriam dois processos no mesmo WhatsApp.
  if (await numeroEmOutroPerfil(db, user.id, numero, existente?.id ?? null))
    return reply.code(409).send({ erro: "Este WhatsApp já está em outro perfil da sua conta." });

  const a = pedido && existente ? existente : await criarAssistente(db, cofre, user.id, user.name);
  if (a.estado === "conectado") return reply.code(409).send({ erro: "Este WhatsApp já está conectado." });
  try {
    const token = cofre.decifrar(a.token_instancia);
    // Código novo sempre num cliente novo: a instância que já existe sem login (código vencido, tentativa
    // anterior, aparelho que saiu) é apagada antes. Na Evolution, um laço de QR de cliente antigo derrubava
    // o pareamento seguinte uns 30 s depois de dar certo (Pedro, 09/12/2026).
    const antes = await evolution.status(token).catch(() => null);
    if (antes && !antes.logado) await evolution.apagarInstancia(a.instancia).catch((err) => req.log.warn({ err: String(err).slice(0, 200) }, "instância antiga não saiu"));
    await evolution.criarInstancia(a.instancia, token);
    await evolution.conectar(token, webhookDe(a, cfg.HOST_INTERNO, cofre.decifrar(a.webhook_token)));
    // O connect sobe o cliente em segundo plano; pedir o código antes de ele conectar fazia a Evolution
    // subir um segundo cliente na mesma instância, e o primeiro derrubava o pareamento (09/12/2026).
    for (let t = 0; t < 20; t++) {
      if ((await evolution.status(token).catch(() => null))?.conectado) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    const codigo = await evolution.parear(token, numero);
    await mudarEstado(db, a.id, "pareando", numero);
    await db.query("UPDATE assistentes SET pareado_por_codigo = true WHERE id = $1", [a.id]);
    // O processo já sobe agora: o histórico chega logo depois do código digitado.
    supervisor.parar(a.id);
    // Sem acesso (não pagou), o processo não sobe: ele leria o histórico, com custo de IA. Sobe no pagamento.
    if (await cobranca.temAcesso(user.id)) await supervisor.iniciar({ ...a, numero, estado: "pareando" });
    return { ...publico({ ...a, numero, estado: "pareando" }), codigo };
  } catch (err) {
    req.log.error({ err: String(err).slice(0, 300), assistente: a.id }, "pareamento falhou");
    return reply.code(502).send({ erro: "O WhatsApp não respondeu agora. Tente de novo em instantes." });
  }
});

// Baixar meus dados (LGPD, portabilidade): tudo o que o assistente guarda, em JSON aberto.
// Lê direto do schema da pessoa; mídia não vai (fica no WhatsApp dela), só o texto.
const TABELAS_EXPORTADAS: Record<string, string> = {
  contatos: "SELECT jid, nome, nome_push, grupo, relacao, resumo, tom, assuntos_abertos, situacao, aguardando, aguardando_desde, memoria, importancia, cadencia_dias, autonomia, acompanhado FROM {s}.contatos WHERE NOT excluido",
  mensagens: "SELECT m.chat_jid, m.remetente_nome, m.de_mim, m.tipo, m.texto, m.enviada_em FROM {s}.mensagens m JOIN {s}.contatos c ON c.jid = m.chat_jid WHERE NOT c.excluido ORDER BY m.chat_jid, m.enviada_em",
  compromissos: "SELECT chat_jid, descricao, quando, responsavel, status, criado_em FROM {s}.compromissos ORDER BY criado_em",
  datas: "SELECT chat_jid, descricao, mes, dia FROM {s}.datas",
  rascunhos: "SELECT chat_jid, texto, status, criado_em, decidido_em FROM {s}.rascunhos ORDER BY criado_em",
  vigias: "SELECT chat_jid, email_assunto, motivo, origem, criado_em, expira_em, respondido_em FROM {s}.vigias ORDER BY criado_em",
  mudancas: "SELECT chat_jid, tipo, descricao, criado_em FROM {s}.mudancas ORDER BY criado_em",
  perfil: "SELECT * FROM {s}.perfil",
};

app.get("/api/teo/conta/exportar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  // Multi WhatsApp: um bloco por número da conta, cada um com os dados do próprio schema.
  const perfis = await assistentesDoUsuario(db, user.id);
  const whatsapp: Array<Record<string, unknown>> = [];
  for (const a of perfis) {
    const dadosDoPerfil: Record<string, unknown> = {};
    if (/^a_[0-9a-f]{12}$/.test(a.esquema)) {
      // Com o usuário do assistente (noEsquema), não com o superusuário do produto.
      await noEsquema(a, async (d) => {
        for (const [nome, sql] of Object.entries(TABELAS_EXPORTADAS)) {
          // O nome do schema já foi validado ao criar (a_ + hex); a tabela pode não existir
          // num assistente antigo, e uma que falte não derruba o resto.
          dadosDoPerfil[nome] = (await d.query(sql.replaceAll("{s}", a.esquema)).catch(() => ({ rows: [] }))).rows;
        }
      }).catch(() => undefined);
    }
    whatsapp.push({ perfil: a.perfil_nome, letra: a.perfil_letra, principal: a.principal, numero: a.numero, estado: a.estado, dados: dadosDoPerfil });
  }
  const dados = {
    formato: "koreos-teo-exportacao-v2",
    gerado_em: new Date().toISOString(),
    conta: { email: user.email, nome: user.name },
    whatsapp,
  };
  req.log.info({ assistentes: perfis.map((a) => a.id) }, "dados exportados a pedido da pessoa");
  reply.header("Cache-Control", "no-store");
  reply.header("Content-Disposition", `attachment; filename="koreos-teo-${new Date().toISOString().slice(0, 10)}.json"`);
  return reply.type("application/json; charset=utf-8").send(JSON.stringify(dados, null, 1));
});

// Excluir a conta (LGPD): desliga, desconecta o WhatsApp e apaga tudo. Pede a palavra
// EXCLUIR no corpo, para um clique sem querer não apagar meses de memória.
app.post<{ Body: { confirmacao?: string } }>("/api/teo/conta/excluir", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  if (req.body?.confirmacao !== "EXCLUIR") return reply.code(400).send({ erro: "Digite EXCLUIR para confirmar." });
  // Antes de apagar: a assinatura do Asaas é encerrada, senão o cartão seguiria sendo cobrado
  // de uma conta que não existe mais. Se o Asaas não confirmar, a conta fica e a pessoa tenta de novo.
  try {
    const c = await cobranca.cancelar(user.id, user.email, { reembolso: true });
    // Boleto (ou estorno recusado) na garantia: a equipe devolve por Pix. A conta some logo depois,
    // então o aviso leva o e-mail e as cobranças.
    if (c.manual.length) {
      const texto = `💸 Teo: reembolso manual da garantia (conta excluída) para ${user.email}: ${c.manual.map((m) => `${m.id} (R$ ${m.valor})`).join(", ")}. Devolver por Pix ou pelo painel do Asaas.`;
      req.log.warn({ usuario: user.id, cobrancas: c.manual.map((m) => m.id) }, "reembolso manual pendente (conta excluída)");
      if (cfg.TEO_TELEGRAM_BOT_TOKEN && cfg.TEO_EQUIPE_CHAT_ID)
        await criarTelegram(cfg.TEO_TELEGRAM_BOT_TOKEN, cfg.TEO_EQUIPE_CHAT_ID).enviarTexto(texto).catch(() => undefined);
    }
  } catch (err) {
    req.log.warn({ err: String(err).slice(0, 200) }, "exclusão de conta: Asaas não cancelou");
    return reply.code(502).send({ erro: "Não consegui encerrar a assinatura agora. Tente de novo em alguns minutos." });
  }
  // Todos os números da conta (multi WhatsApp), os secundários antes do principal. Se um não sair, a
  // conta fica: o DELETE do usuário levaria a linha em `assistentes` em cascata e deixaria o schema e
  // o papel do Postgres órfãos, sem ninguém para pedir de novo.
  const perfis = await assistentesDoUsuario(db, user.id);
  const falharam: string[] = [];
  for (const a of [...perfis].reverse()) {
    // O principal só sai depois de todos os outros: sem ele, a conta ficaria sem âncora até a nova tentativa.
    if (a.principal && falharam.length) break;
    try {
      await desligarEApagarPerfil(a);
    } catch (err) {
      falharam.push(a.id);
      req.log.warn({ assistente: a.id, err: String(err).slice(0, 200) }, "exclusão de conta: perfil não apagou");
    }
  }
  if (falharam.length) return reply.code(500).send({ erro: "A assinatura foi encerrada, mas não consegui apagar tudo agora. Tente excluir de novo em alguns minutos." });
  // Sessões, contas de login e o resto do Better Auth saem em cascata com o usuário.
  await db.query(`DELETE FROM "user" WHERE id = $1`, [user.id]);
  req.log.info({ assistentes: perfis.map((a) => a.id) }, "conta excluída a pedido da pessoa");
  return { ok: true };
});

/**
 * Desliga um perfil e apaga tudo dele: o processo, a sessão e a instância na Evolution, o schema,
 * o papel do Postgres e a linha (LGPD). Qualquer falha sobe, para a rota não seguir com dado pela
 * metade: a pessoa tenta de novo e cada passo aguenta ser repetido.
 */
async function desligarEApagarPerfil(a: Assistente): Promise<void> {
  await tirarSecundarioDoGrupo(a);
  // Parado no banco antes de tudo: o vigia, a conciliação e o reinício automático não religam um
  // perfil que está sendo apagado (nem o que ficou pela metade, até a nova tentativa).
  await mudarEstado(db, a.id, "parado");
  supervisor.parar(a.id);
  if (evolution) {
    // Sessão já deslogada falha no logout: tudo bem, apagar a instância derruba a sessão de todo jeito.
    await evolution.sair(cofre.decifrar(a.token_instancia)).catch(() => null);
    // Já a instância precisa sair antes do banco: depois dele, ninguém mais sabe o nome dela. Se a
    // Evolution falhar, nada é apagado e a pessoa tenta de novo (apagarInstancia é idempotente).
    await evolution.apagarInstancia(a.instancia);
  }
  await apagarAssistente(db, a);
}

// Apagar um número da conta (multi WhatsApp). O principal guarda o grupo 🤖 Teo, a frota e os avisos
// da conta: ele só sai com a conta inteira (Ajustes → Excluir conta). Pede EXCLUIR, como a conta.
app.delete<{ Params: { id: string }; Body: { confirmacao?: string } }>("/api/teo/perfis/:id", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ code: "SEM_SESSAO", message: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ code: "ORIGEM", message: "Origem não permitida." });
  if (req.body?.confirmacao !== "EXCLUIR") return reply.code(400).send({ code: "CONFIRMACAO", message: "Digite EXCLUIR para confirmar." });
  // assistenteDoPerfil confere o dono: id de outra conta é 404, igual a um que não existe.
  const a = await assistenteDoPerfil(db, user.id, req.params.id);
  if (!a) return reply.code(404).send({ code: "SEM_PERFIL", message: "Perfil não encontrado." });
  if (a.principal) return reply.code(409).send({ code: "PRINCIPAL", message: "O perfil principal guarda o grupo e os avisos da conta: ele só sai junto com a conta." });
  try {
    await desligarEApagarPerfil(a);
  } catch (err) {
    req.log.warn({ assistente: a.id, err: String(err).slice(0, 200) }, "perfil não apagou");
    return reply.code(500).send({ code: "FALHOU", message: "Não consegui apagar este número agora. Tente de novo em alguns minutos." });
  }
  req.log.info({ assistente: a.id }, "perfil apagado a pedido da pessoa");
  return { ok: true };
});

// ─── Painel antigo: aposentado em 28/11/2026 pelas telas novas (Agora, Pessoas, Atividade) ───
// Link salvo continua funcionando: vai para o Agora. A função fica para referência até a
// próxima limpeza; as ações do painel seguem em uso pelo /app/acao do assistente.
app.get("/painel/*", async (_req, reply) => reply.redirect("/inicio", 301));
void painelDoAssistente;

async function painelDoAssistente(
  req: { headers: Record<string, unknown>; params: { token: string }; method: string; url: string; body?: unknown },
  reply: import("fastify").FastifyReply,
) {
  const user = await usuarioDa(req);
  if (!user) return reply.redirect(`/entrar?volta=${encodeURIComponent(req.url.split("?")[0]!)}`, 303);
  const a = await assistenteDoUsuario(db, user.id);
  // O token do caminho tem de ser o do assistente desta pessoa: sem isso, 404 (não 403,
  // para não confirmar que o endereço existe).
  if (!a || !mesmoSegredo(req.params.token, tokenPainelDe(cofre, a.id))) return reply.code(404).send();
  if (req.method === "POST" && !origemConfere(req)) return reply.code(403).send();
  if (!supervisor.rodando(a.id)) return reply.code(503).type("text/html; charset=utf-8").send("O seu assistente não está ligado agora.");
  const corpo = req.method === "POST" ? new URLSearchParams((req.body ?? {}) as Record<string, string>).toString() : undefined;
  const r = await fetch(`http://127.0.0.1:${a.porta}${req.url}`, {
    method: req.method,
    headers: corpo ? { "Content-Type": "application/x-www-form-urlencoded" } : {},
    body: corpo,
    redirect: "manual",
    signal: AbortSignal.timeout(60_000),
  }).catch(() => null);
  if (!r) return reply.code(502).send();
  reply.code(r.status);
  for (const h of ["content-type", "location", "cache-control", "x-robots-tag"]) {
    const v = r.headers.get(h);
    if (v) reply.header(h, v);
  }
  return reply.send(Buffer.from(await r.arrayBuffer()));
}

// ─── Conexões com Google e Microsoft (tela Conexões) ─────────────────────────────

interface Provedor {
  nome: string;
  autorizar: string;
  token: string;
  revogar?: (refresh: string) => Promise<unknown>;
  clientId: string;
  clientSecret: string;
  escopos: string[];
  extras: Record<string, string>;
}

/**
 * Escopos: Google, só o que o Teo usa sozinho (agendas que a pessoa usa, livre/ocupado, contatos em
 * leitura e a pasta do Teo no Drive; ver escopos_google.ts). Microsoft: Outlook (e-mail e
 * agenda), Contatos, OneDrive e To Do. Enviar e-mail fica nas travas do
 * assistente (só para endereço que o dono digitou), não no escopo.
 */
const PROVEDORES: Record<"google" | "microsoft", Provedor | null> = {
  google:
    cfg.GOOGLE_CLIENT_ID && cfg.GOOGLE_CLIENT_SECRET
      ? {
          nome: "Google",
          autorizar: "https://accounts.google.com/o/oauth2/v2/auth",
          token: "https://oauth2.googleapis.com/token",
          revogar: (refresh) => fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refresh)}`, { method: "POST" }),
          clientId: cfg.GOOGLE_CLIENT_ID,
          clientSecret: cfg.GOOGLE_CLIENT_SECRET,
          // Escopo mínimo (verificação do Google, 30/11/2026): eventos (calendar.events), livre/ocupado
          // (calendar.freebusy), nunca `auth/calendar` nem a lista das agendas (a pessoa indica as outras). A lista e o porquê de
          // cada escopo ficam em escopos_google.ts, onde o teste confere.
          escopos: ESCOPOS_GOOGLE_PRODUTO,
          // consent: garante o refresh token mesmo para quem já autorizou antes.
          extras: { access_type: "offline", prompt: "consent select_account", include_granted_scopes: "false" },
        }
      : null,
  microsoft:
    cfg.MICROSOFT_CLIENT_ID && cfg.MICROSOFT_CLIENT_SECRET
      ? {
          nome: "Microsoft",
          autorizar: `https://login.microsoftonline.com/${cfg.MICROSOFT_TENANT_ID}/oauth2/v2.0/authorize`,
          token: `https://login.microsoftonline.com/${cfg.MICROSOFT_TENANT_ID}/oauth2/v2.0/token`,
          clientId: cfg.MICROSOFT_CLIENT_ID,
          clientSecret: cfg.MICROSOFT_CLIENT_SECRET,
          escopos: [
            "openid",
            "email",
            "offline_access",
            "User.Read",
            "Mail.ReadWrite",
            "Mail.Send",
            "Calendars.ReadWrite",
            "Contacts.ReadWrite",
            "Files.ReadWrite.All",
            "Tasks.ReadWrite",
          ],
          extras: { prompt: "select_account", response_mode: "query" },
        }
      : null,
};

const COOKIE_ESTADO = origem.startsWith("https://") ? "__Host-teo.oauth_estado" : "teo.oauth_estado";
const seguro = origem.startsWith("https://") ? "; Secure" : "";

function lerCookie(req: { headers: Record<string, unknown> }, nome: string): string | null {
  for (const parte of String(req.headers.cookie ?? "").split(";")) {
    const [k, ...v] = parte.trim().split("=");
    if (k === nome) return decodeURIComponent(v.join("="));
  }
  return null;
}

/**
 * Multi WhatsApp (F5): o perfil que a tela escolheu. Vem em `?perfil=`, no cabeçalho `X-Teo-Perfil`
 * (o site repassa) ou no cookie `teo.perfil` (o seletor grava). Toda leitura passa por
 * `assistenteDoPerfil`, que confere o dono: id de outra conta é 404, como um que não existe. O
 * cookie velho (perfil apagado) cai no principal em silêncio; o pedido explícito, não.
 */
async function perfilDaSessao(req: { headers: Record<string, unknown>; query?: unknown }, userId: string): Promise<Assistente | null> {
  const q = (req.query as Record<string, unknown> | undefined)?.perfil;
  const h = req.headers["x-teo-perfil"];
  const explicito = typeof q === "string" && q ? q : typeof h === "string" && h ? h : null;
  const pedido = explicito && explicito !== "todos" ? explicito : null;
  if (pedido) {
    const a = await assistenteDoPerfil(db, userId, pedido);
    if (!a) throw Object.assign(new Error("Perfil não encontrado."), { statusCode: 404 });
    return a;
  }
  const cookie = lerCookie(req, "teo.perfil");
  if (cookie && cookie !== "todos" && !explicito) {
    const a = await assistenteDoPerfil(db, userId, cookie);
    if (a) return a;
  }
  return assistenteDoUsuario(db, userId);
}

function provedorDe(nome: string): ["google" | "microsoft", Provedor] | null {
  if (nome !== "google" && nome !== "microsoft") return null;
  const p = PROVEDORES[nome];
  return p ? [nome, p] : null;
}

/** Reinicia o processo de um número para ele ler as conexões novas do ambiente (o principal, sem `perfil`). */
async function reiniciarAssistente(userId: string, perfil?: Assistente | null) {
  const a = perfil ?? (await assistenteDoUsuario(db, userId));
  if (!a) return;
  supervisor.parar(a.id);
  if (await cobranca.temAcesso(userId)) await supervisor.iniciar(a);
}

/** O que a tela Conexões mostra de cada serviço. */
app.get("/api/teo/conexoes", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  reply.header("Cache-Control", "no-store");
  const a = await perfilDaSessao(req, user.id);
  const ligadas = a
    ? await db.query<{ provedor: string; conta: string; escopos: string[]; conectado_em: Date; padrao: boolean }>(
        "SELECT provedor, conta, escopos, conectado_em, padrao FROM conexoes WHERE assistente_id = $1 ORDER BY padrao DESC, conectado_em",
        [a.id],
      )
    : { rows: [] };
  const extras = a?.env_extra ? (JSON.parse(cofre.decifrar(a.env_extra)) as Record<string, string>) : {};
  // `conta`, `escopos` e `desde` são os da conta padrão (as telas antigas leem assim); `contas` traz todas.
  const de = (nome: "google" | "microsoft") => {
    const todas = ligadas.rows.filter((x) => x.provedor === nome);
    const l = todas[0];
    return {
      disponivel: Boolean(PROVEDORES[nome]),
      ligado: Boolean(l),
      conta: l?.conta || null,
      escopos: l?.escopos ?? [],
      desde: l?.conectado_em ?? null,
      contas: todas.map((x) => ({ conta: x.conta || null, escopos: x.escopos, desde: x.conectado_em, padrao: x.padrao })),
    };
  };
  return {
    whatsapp: publico(a),
    google: de("google"),
    microsoft: de("microsoft"),
    koreos: { ligado: Boolean(extras.KOREOS_MCP_TOKEN) },
    telegram: { ligado: Boolean(extras.TELEGRAM_BOT_TOKEN && extras.TELEGRAM_CHAT_ID) },
  };
});

// Para onde a autorização volta: o passo a passo (`/comecar`) ou as Conexões. Lista fechada, para
// a volta nunca virar redirecionamento aberto.
const VOLTAS = new Set(["conexoes", "comecar"]);

app.get<{ Params: { provedor: string }; Querystring: { volta?: string } }>("/api/teo/conexoes/:provedor/ligar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.redirect("/entrar?volta=%2Fconexoes", 303);
  const achado = provedorDe(req.params.provedor);
  if (!achado) return reply.code(404).send();
  const [nome, p] = achado;
  const a = await perfilDaSessao(req, user.id);
  if (!a || a.estado === "novo") return reply.redirect("/conexoes?erro=whatsapp", 303);
  // O estado amarra a volta a este navegador (CSRF do OAuth): cookie só do host, 10 min. A tela de
  // volta vai no fim do estado, que o cookie confere inteiro.
  const volta = VOLTAS.has(String(req.query.volta)) ? String(req.query.volta) : "conexoes";
  // O perfil vai no estado (F5): a volta liga a conta ao número que a pessoa escolheu, conferido de novo lá.
  const estado = `${nome}.${randomBytes(24).toString("base64url")}.${a.id}.${volta}`;
  reply.header("Set-Cookie", `${COOKIE_ESTADO}=${estado}; Path=/; Max-Age=600; HttpOnly; SameSite=Lax${seguro}`);
  const u = new URL(p.autorizar);
  u.search = new URLSearchParams({
    client_id: p.clientId,
    redirect_uri: `${origem}/api/teo/conexoes/${nome}/volta`,
    response_type: "code",
    scope: p.escopos.join(" "),
    state: estado,
    ...p.extras,
  }).toString();
  return reply.redirect(u.toString(), 303);
});

app.get<{ Params: { provedor: string }; Querystring: { code?: string; state?: string; error?: string } }>(
  "/api/teo/conexoes/:provedor/volta",
  async (req, reply) => {
    const user = await usuarioDa(req);
    if (!user) return reply.redirect("/entrar?volta=%2Fconexoes", 303);
    const achado = provedorDe(req.params.provedor);
    if (!achado) return reply.code(404).send();
    const [nome, p] = achado;
    const estado = lerCookie(req, COOKIE_ESTADO);
    reply.header("Set-Cookie", `${COOKIE_ESTADO}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${seguro}`);
    const fim = String(estado ?? "").split(".").at(-1) ?? "";
    const destino = `/${VOLTAS.has(fim) ? fim : "conexoes"}`;
    if (req.query.error) return reply.redirect(`${destino}?${nome}=cancelado`, 303);
    if (!estado || estado !== req.query.state || !estado.startsWith(`${nome}.`) || !req.query.code) {
      return reply.redirect(`${destino}?${nome}=erro`, 303);
    }
    // O id do perfil está no estado (o cookie confere o estado inteiro); assistenteDoPerfil confere o dono.
    const partes = estado.split(".");
    const a = partes.length >= 4 ? await assistenteDoPerfil(db, user.id, partes[2]) : await assistenteDoUsuario(db, user.id);
    if (!a) return reply.redirect(destino, 303);
    const r = await fetch(p.token, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: req.query.code,
        client_id: p.clientId,
        client_secret: p.clientSecret,
        redirect_uri: `${origem}/api/teo/conexoes/${nome}/volta`,
        grant_type: "authorization_code",
      }),
    }).catch(() => null);
    const t = (await r?.json().catch(() => null)) as { refresh_token?: string; id_token?: string; scope?: string } | null;
    if (!r?.ok || !t?.refresh_token) {
      req.log.warn({ status: r?.status, provedor: nome, assistente: a.id }, "troca do código OAuth falhou");
      return reply.redirect(`${destino}?${nome}=erro`, 303);
    }
    // A conta vem no id_token, que o provedor acabou de entregar por canal direto.
    let conta: string | null = null;
    try {
      const c = JSON.parse(Buffer.from(String(t.id_token).split(".")[1] ?? "", "base64url").toString("utf8"));
      conta = c.email ?? c.preferred_username ?? null;
    } catch {
      /* fica sem a conta */
    }
    const escopos = String(t.scope ?? "").split(/\s+/).filter(Boolean);
    await db.query(
      `INSERT INTO conexoes (assistente_id, provedor, refresh, conta, escopos, padrao)
       VALUES ($1, $2, $3, $4, $5, NOT EXISTS (SELECT 1 FROM conexoes WHERE assistente_id = $1 AND provedor = $2))
       ON CONFLICT (assistente_id, provedor, conta) DO UPDATE SET refresh = EXCLUDED.refresh,
         escopos = EXCLUDED.escopos, conectado_em = now()`,
      [a.id, nome, cofre.cifrar(t.refresh_token), (conta ?? "").toLowerCase(), escopos],
    );
    await reiniciarAssistente(user.id, a);
    return reply.redirect(`${destino}?${nome}=ok`, 303);
  },
);

app.post<{ Params: { provedor: string }; Body: { conta?: string } }>("/api/teo/conexoes/:provedor/desligar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const a = await perfilDaSessao(req, user.id);
  if (!a) return { ok: true };
  const conta = typeof req.body?.conta === "string" ? req.body.conta.toLowerCase() : null;
  const r = await db.query<{ refresh: string }>(
    "DELETE FROM conexoes WHERE assistente_id = $1 AND provedor = $2 AND ($3::text IS NULL OR conta = $3) RETURNING refresh",
    [a.id, req.params.provedor, conta],
  );
  // Saiu a padrão: a mais antiga que sobrou assume.
  await db.query(
    `UPDATE conexoes SET padrao = TRUE WHERE assistente_id = $1 AND provedor = $2
       AND NOT EXISTS (SELECT 1 FROM conexoes WHERE assistente_id = $1 AND provedor = $2 AND padrao)
       AND conta = (SELECT conta FROM conexoes WHERE assistente_id = $1 AND provedor = $2 ORDER BY conectado_em LIMIT 1)`,
    [a.id, req.params.provedor],
  );
  // Revoga no provedor também, para o acesso não continuar valendo fora do Teo.
  const p = provedorDe(req.params.provedor)?.[1];
  for (const l of r.rows) if (p?.revogar && l.refresh) await p.revogar(cofre.decifrar(l.refresh)).catch(() => null);
  await reiniciarAssistente(user.id, a);
  return { ok: true };
});

// A conta padrão do provedor: onde o Teo cria evento e guarda arquivo.
app.post<{ Params: { provedor: string }; Body: { conta?: string } }>("/api/teo/conexoes/:provedor/padrao", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const a = await perfilDaSessao(req, user.id);
  const conta = String(req.body?.conta ?? "").toLowerCase();
  if (!a) return { ok: true };
  const existe = await db.query("SELECT 1 FROM conexoes WHERE assistente_id = $1 AND provedor = $2 AND conta = $3", [a.id, req.params.provedor, conta]);
  if (!existe.rowCount) return reply.code(404).send({ erro: "Conta não encontrada." });
  await db.query("UPDATE conexoes SET padrao = FALSE WHERE assistente_id = $1 AND provedor = $2", [a.id, req.params.provedor]);
  await db.query("UPDATE conexoes SET padrao = TRUE WHERE assistente_id = $1 AND provedor = $2 AND conta = $3", [a.id, req.params.provedor, conta]);
  await reiniciarAssistente(user.id, a);
  return { ok: true };
});

// ─── WhatsApp: QR code e desconectar ─────────────────────────────────────────────

app.post<{ Body: { numero?: string; perfil?: string } }>("/api/teo/assistente/qr", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  if (!evolution) return reply.code(503).send({ erro: "A conexão com o WhatsApp ainda não está ligada no servidor." });
  // Sem acesso, o processo não sobe, e o histórico que o WhatsApp manda no minuto do pareamento batia
  // numa porta fechada: quem pagava depois começava sem conversa antiga. Primeiro o acesso.
  if (!(await cobranca.temAcesso(user.id)))
    return reply.code(402).send({ erro: "Assine primeiro: o seu histórico chega no minuto em que o WhatsApp conecta, e o Teo precisa estar ligado para guardá-lo." });
  // No QR o número é opcional (14/12/2026): o login diz qual conectou (conferirPareamento lê na
  // Evolution) e as travas de outra conta e de outro perfil valem ali (aplicarNumeroReal). Digitado,
  // elas já valem antes, como sempre.
  const digitado = typeof req.body?.numero === "string" && req.body.numero.trim() !== "";
  const numero = digitado ? normalizarNumero(req.body?.numero) : null;
  if (digitado && !numero) return reply.code(400).send({ erro: "Número inválido. Use DDD e número, como 51 99999-0000, ou deixe em branco." });
  // Um WhatsApp, uma conta: o número ligado a outra conta não conecta (e a indicação vale uma vez por número).
  if (numero && (await numeroEmOutraConta(db, user.id, numero))) return reply.code(409).send({ erro: "Este WhatsApp já está ligado a outra conta do Teo. Entre por ela, ou desconecte o WhatsApp lá antes." });
  // Multi WhatsApp (F5): com `perfil`, o número vai para aquele perfil da conta (criado em /api/teo/perfis);
  // sem ele, o principal, como sempre. assistenteDoPerfil confere o dono: perfil de outra conta é 404.
  const pedido = typeof req.body?.perfil === "string" && req.body.perfil ? req.body.perfil : null;
  const existente = pedido ? await assistenteDoPerfil(db, user.id, pedido) : await assistenteDoUsuario(db, user.id);
  if (pedido && !existente) return reply.code(404).send({ erro: "Perfil não encontrado." });
  // O mesmo número em outro perfil desta conta seriam dois processos no mesmo WhatsApp.
  if (numero && (await numeroEmOutroPerfil(db, user.id, numero, existente?.id ?? null)))
    return reply.code(409).send({ erro: "Este WhatsApp já está em outro perfil da sua conta." });
  const a = pedido && existente ? existente : await criarAssistente(db, cofre, user.id, user.name);
  if (a.estado === "conectado") return reply.code(409).send({ erro: "Este WhatsApp já está conectado." });
  const token = cofre.decifrar(a.token_instancia);
  // Renovação da imagem (a tela pede a cada 20 s): só busca o QR atual. Recriar a instância e
  // reiniciar o assistente aqui derrubava o login de quem estava lendo o código (28/11, Toshio).
  if (a.estado === "pareando" && !(a as Assistente & { pareado_por_codigo?: boolean }).pareado_por_codigo && (!numero || a.numero === numero)) {
    const qr = await evolution.qr(token).catch(() => "");
    if (qr) return { ...publico(a), qr };
  }
  try {
    await evolution.criarInstancia(a.instancia, token);
    await evolution.conectar(token, webhookDe(a, cfg.HOST_INTERNO, cofre.decifrar(a.webhook_token)));
    const qr = await evolution.qr(token);
    await mudarEstado(db, a.id, "pareando", numero ?? undefined);
    await db.query("UPDATE assistentes SET pareado_por_codigo = false WHERE id = $1", [a.id]);
    supervisor.parar(a.id);
    const n = numero ?? a.numero;
    if (await cobranca.temAcesso(user.id)) await supervisor.iniciar({ ...a, numero: n, estado: "pareando" });
    return { ...publico({ ...a, numero: n, estado: "pareando" }), qr };
  } catch (err) {
    // "no QR code available" é a Evolution ainda gerando o código: a tela pede para tentar de novo e
    // passa. Só o resto é erro de verdade (e vira alerta no registro).
    const msg = String(err).slice(0, 300);
    if (/no QR code available/i.test(msg)) req.log.warn({ err: msg, assistente: a.id }, "QR ainda não saiu");
    else req.log.error({ err: msg, assistente: a.id }, "QR falhou");
    return reply.code(502).send({ erro: "O WhatsApp não respondeu agora. Tente de novo em instantes." });
  }
});

app.post<{ Body: { perfil?: string } }>("/api/teo/assistente/desconectar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const pedido = typeof req.body?.perfil === "string" && req.body.perfil ? req.body.perfil : null;
  const a = pedido ? await assistenteDoPerfil(db, user.id, pedido) : await assistenteDoUsuario(db, user.id);
  if (pedido && !a) return reply.code(404).send({ erro: "Perfil não encontrado." });
  if (!a) return { ok: true };
  // O principal é a âncora da conta (grupo 🤖 Teo, avisos): com outro número ligado, ele fica.
  if (a.principal && (await assistentesDoUsuario(db, user.id)).some((p) => !p.principal && (p.estado === "pareando" || p.estado === "conectado")))
    return reply.code(409).send({ erro: "Este é o WhatsApp principal da conta. Desconecte antes os outros números." });
  await tirarSecundarioDoGrupo(a);
  supervisor.parar(a.id);
  if (evolution) await evolution.sair(cofre.decifrar(a.token_instancia)).catch(() => null);
  await mudarEstado(db, a.id, "parado");
  // A memória fica: reconectar o mesmo número continua de onde parou.
  return publico({ ...a, estado: "parado" });
});

// ─── Agentes (MCP): quem está conectado, revogar e chave pessoal ─────────────────

app.get("/api/teo/agentes", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  const a = await assistenteDoUsuario(db, user.id);
  reply.header("Cache-Control", "no-store");
  if (!a) return { endereco: `${origem}/mcp`, conexoes: [] };
  const r = await db.query<{ id: string; rotulo: string; criado_em: Date; usado_em: Date | null; chave: boolean; permissao: string }>(
    `SELECT id::text, rotulo, criado_em, usado_em, client_id = 'teo-chave-pessoal' AS chave, permissao FROM mcp_tokens
     WHERE assistente_id = $1 AND revogado_em IS NULL AND (refresh_expira_em > now() OR client_id = 'teo-chave-pessoal')
     ORDER BY criado_em DESC`,
    [a.id],
  );
  return { endereco: `${origem}/mcp`, conexoes: r.rows };
});

app.post<{ Body: { id?: string } }>("/api/teo/agentes/revogar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const a = await assistenteDoUsuario(db, user.id);
  if (!a || !/^\d+$/.test(String(req.body?.id ?? ""))) return reply.code(400).send({ erro: "Conexão inválida." });
  await db.query("UPDATE mcp_tokens SET revogado_em = now() WHERE id = $1 AND assistente_id = $2 AND revogado_em IS NULL", [
    req.body!.id,
    a.id,
  ]);
  return { ok: true };
});

app.post<{ Body: { rotulo?: string; permissao?: string } }>("/api/teo/agentes/chave", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const a = await assistenteDoUsuario(db, user.id);
  if (!a || a.estado === "novo") return reply.code(409).send({ erro: "Conecte o seu WhatsApp antes." });
  const rotulo = String(req.body?.rotulo ?? "").trim().slice(0, 80) || "Chave pessoal";
  reply.header("Cache-Control", "no-store");
  // Mostrada uma vez só: o banco guarda o hash.
  return { chave: await oauth.criarChavePessoal(a.id, rotulo, req.body?.permissao) };
});

// ─── KoreOS: o token MCP do KoreOS da pessoa, para o assistente consultar ─────────

app.post<{ Body: { token?: string } }>("/api/teo/conexoes/koreos", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const a = await perfilDaSessao(req, user.id);
  if (!a) return reply.code(409).send({ erro: "Conecte o seu WhatsApp antes." });
  const token = String(req.body?.token ?? "").trim();
  if (token && !/^kore_mcp_[A-Za-z0-9_-]{20,}$/.test(token)) {
    return reply.code(400).send({ erro: "Esse não parece um token MCP do KoreOS (kore_mcp_…)." });
  }
  const extras = a.env_extra ? (JSON.parse(cofre.decifrar(a.env_extra)) as Record<string, string>) : {};
  if (token) {
    extras.KOREOS_MCP_TOKEN = token;
    extras.KOREOS_MCP_URL = extras.KOREOS_MCP_URL || "https://api.koreos.pro/api/mcp/server";
  } else {
    delete extras.KOREOS_MCP_TOKEN;
  }
  await db.query("UPDATE assistentes SET env_extra = $2, atualizado_em = now() WHERE id = $1", [a.id, cofre.cifrar(JSON.stringify(extras))]);
  await reiniciarAssistente(user.id, a);
  return { ok: true, koreos: Boolean(token) };
});

// ─── MCP com OAuth: claude.ai e Claude Code de qualquer lugar (F4) ──────────────────

const oauth = criarOAuth(db);

function erroOAuth(reply: { code(n: number): { send(o: unknown): unknown } }, err: unknown) {
  if (err instanceof ErroOAuth) return reply.code(err.status).send({ error: err.codigo, error_description: err.message });
  app.log.error({ err: String(err).slice(0, 300) }, "erro no OAuth do MCP");
  return reply.code(500).send({ error: "server_error", error_description: "Erro interno." });
}

// Diretório de plugins da OpenAI: prova que o domínio do MCP é nosso. Texto puro, só o token.
app.get("/.well-known/openai-apps-challenge", async (_req, reply) =>
  cfg.OPENAI_APPS_CHALLENGE ? reply.type("text/plain").header("Cache-Control", "no-store").send(cfg.OPENAI_APPS_CHALLENGE.trim()) : reply.code(404).send(),
);

for (const caminho of ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"]) {
  app.get(caminho, async (_req, reply) => reply.header("Cache-Control", "public, max-age=300").send(metadadosDoRecurso(origem)));
}
for (const caminho of ["/.well-known/oauth-authorization-server", "/.well-known/oauth-authorization-server/mcp"]) {
  app.get(caminho, async (_req, reply) => reply.header("Cache-Control", "public, max-age=300").send(metadadosDoServidor(origem)));
}
app.post<{ Body: Record<string, unknown> }>("/oauth/register", async (req, reply) => {
  try {
    return reply.code(201).header("Cache-Control", "no-store").send(await oauth.registrar(req.body ?? {}));
  } catch (err) {
    return erroOAuth(reply, err);
  }
});
app.post<{ Body: Record<string, unknown> }>("/oauth/token", async (req, reply) => {
  reply.header("Cache-Control", "no-store");
  try {
    return await oauth.emitirToken(req.body ?? {}, req.headers.authorization);
  } catch (err) {
    return erroOAuth(reply, err);
  }
});
app.post<{ Body: Record<string, unknown> }>("/oauth/revoke", async (req, reply) => {
  await oauth.revogar(req.body?.token).catch(() => null);
  return reply.code(200).send({});
});

// Tela de consentimento (no web, /conectar-agente): quem pede e a decisão da pessoa.
app.get<{ Querystring: Record<string, string> }>("/api/teo/oauth/descrever", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  const a = await assistenteDoUsuario(db, user.id);
  const d = await oauth.descrever(req.query.client_id, req.query.redirect_uri);
  return { ...d, temAssistente: Boolean(a && a.estado !== "novo") };
});
app.post<{ Body: Record<string, unknown> }>("/api/teo/oauth/autorizar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const a = await assistenteDoUsuario(db, user.id);
  if (!a || a.estado === "novo") return reply.code(409).send({ erro: "Conecte o seu WhatsApp antes de ligar um agente." });
  try {
    return { redirecionar: await oauth.autorizar(a.id, req.body ?? {}) };
  } catch (err) {
    return erroOAuth(reply, err);
  }
});

// /mcp: o token diz de quem é; a chamada vai para o MCP do processo daquela pessoa.
const avisoDe401 = `Bearer resource_metadata="${origem}/.well-known/oauth-protected-resource"`;
app.post("/mcp", async (req, reply) => {
  const acesso = await oauth.acessoDoToken(req.headers.authorization);
  const id = acesso?.assistente;
  if (id && !(await acessoDoAssistente(id)))
    return reply.code(402).send({ jsonrpc: "2.0", error: { code: -32000, message: `O Teo está sem assinatura ativa. Assine em ${origem}/ajustes para continuar.` }, id: null });
  if (!id) return reply.code(401).header("WWW-Authenticate", avisoDe401).send({ error: "invalid_token" });
  const dono = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [id])).rows[0];
  // Multi WhatsApp (F6): o token é da conta (emitido pelo principal). Com dois ou mais números
  // rodando, o agregador (mcp_conta.ts) fica na frente; com um, o repasse direto de sempre.
  const rodando = dono ? (await assistentesDoUsuario(db, dono.user_id)).filter((p) => (p.estado === "pareando" || p.estado === "conectado") && supervisor.rodando(p.id)) : [];
  if (rodando.length >= 2) return mcpDaConta(req.body, rodando, acesso!.permissao, reply);
  const a = rodando[0] ?? dono;
  // No onboarding o processo reinicia (grupo pronto, pagamento): a primeira chamada do conector caía
  // num 503 e o Claude marcava o Teo como quebrado. Espera até 10 s ele voltar.
  for (let t = 0; a && !supervisor.rodando(a.id) && (a.estado === "conectado" || a.estado === "pareando") && t < 20; t++)
    await new Promise((r) => setTimeout(r, 500));
  if (!a || !supervisor.rodando(a.id)) {
    return reply.code(503).send({ jsonrpc: "2.0", error: { code: -32000, message: "O seu assistente não está ligado agora. Confira o WhatsApp em teo.koreos.pro." }, id: null });
  }
  const r = await fetch(`http://127.0.0.1:${a.porta}/mcp`, {
    method: "POST",
    // A permissão que a pessoa deu a esta conexão: o assistente só lista o que ela permite.
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${tokenMcpDe(cofre, a.id)}`,
      "X-Teo-Permissao": acesso!.permissao,
    },
    body: JSON.stringify(req.body ?? null),
    signal: AbortSignal.timeout(120_000),
  }).catch((err) => {
    req.log.warn({ err: String(err).slice(0, 200), assistente: a.id }, "MCP do assistente não respondeu");
    return null;
  });
  if (!r) return reply.code(502).send({ jsonrpc: "2.0", error: { code: -32000, message: "O assistente não respondeu." }, id: null });
  reply.code(r.status).header("Content-Type", r.headers.get("content-type") ?? "application/json");
  return reply.send(await r.text());
});
app.get("/mcp", async (_req, reply) => reply.code(405).header("Allow", "POST").send());

/** O MCP de cada número, chamado pelo agregador da conta. */
async function chamarMcpDoPerfil(a: Assistente, corpo: unknown, permissao: string, timeoutMs: number, fora?: DisparoFora) {
  const r = await fetch(`http://127.0.0.1:${a.porta}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${tokenMcpDe(cofre, a.id)}`,
      "X-Teo-Permissao": permissao,
      ...(fora ? { "X-Teo-Disparo-Fora": Buffer.from(JSON.stringify(fora)).toString("base64") } : {}),
    },
    body: JSON.stringify(corpo ?? null),
    signal: AbortSignal.timeout(timeoutMs),
  }).catch(() => null);
  if (!r?.ok) return null;
  return (await r.json().catch(() => null)) as { jsonrpc: string; id: unknown; result?: any; error?: any } | null;
}

/**
 * Anti-disparo da conta: o que os OUTROS números mandaram nas últimas 24 h, lido direto nos schemas
 * deles (as mesmas regras de anti_disparo.ts). O número que vai enviar soma isto ao que é dele.
 */
async function foraDoDisparo(perfis: Assistente[], alvoId: string, texto: string): Promise<DisparoFora> {
  const conversas = new Set<string>();
  let frios = 0;
  for (const p of perfis) {
    if (p.id === alvoId) continue;
    await noEsquema(p, async (d) => {
      if (texto.trim().length >= 30) {
        const r = await d.query<{ chat_jid: string; texto: string }>(
          `SELECT r.chat_jid, r.texto FROM rascunhos r JOIN contatos c ON c.jid = r.chat_jid
            WHERE NOT c.canal AND ((r.status = 'enviado' AND r.decidido_em > now() - interval '24 hours') OR (r.status = 'aguardando' AND r.criado_em > now() - interval '24 hours'))`,
        );
        for (const x of r.rows) if (semelhanca(texto, x.texto) >= PARECIDO) conversas.add(x.chat_jid.split("@")[0]);
      }
      const f = await d.query<{ n: number }>(
        `SELECT count(DISTINCT r.chat_jid)::int AS n FROM rascunhos r JOIN contatos c ON c.jid = r.chat_jid
          WHERE r.status = 'enviado' AND r.decidido_em > now() - interval '24 hours' AND NOT c.grupo AND NOT c.canal
            AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.chat_jid = r.chat_jid AND NOT m.de_mim)`,
      );
      frios += f.rows[0]?.n ?? 0;
    }).catch((err) => app.log.warn({ err: String(err).slice(0, 200), assistente: p.id }, "anti-disparo da conta: um número não leu"));
  }
  return { conversas: [...conversas], frios };
}

/** O agregador da conta (mcp_conta.ts), com os números rodando, o principal primeiro. */
async function mcpDaConta(corpo: unknown, perfis: Assistente[], permissao: string, reply: import("fastify").FastifyReply) {
  const ordenados = [...perfis].sort((x, y) => Number(y.principal) - Number(x.principal) || x.ordem - y.ordem);
  const porId = new Map(ordenados.map((p) => [p.id, p]));
  const deps: DepsAgregador = {
    perfis: ordenados.map((p) => ({ id: p.id, nome: p.perfil_nome, letra: p.perfil_letra, numero: p.numero, principal: p.principal })),
    chamar: (id, c, t, fora) => chamarMcpDoPerfil(porId.get(id)!, c, permissao, t, fora),
    foraDoDisparo: (alvo, texto) => foraDoDisparo(ordenados, alvo.id, texto),
  };
  const pedidos = Array.isArray(corpo) ? corpo : [corpo];
  const respostas = (await Promise.all(pedidos.map((p) => tratarMcpDaConta(p as never, deps)))).filter(Boolean);
  reply.header("Content-Type", "application/json");
  if (!respostas.length) return reply.code(202).send();
  return reply.send(Array.isArray(corpo) ? respostas : respostas[0]);
}

// /arquivo: baixar e subir arquivos das conversas, com o mesmo token do /mcp (os scripts
// do dono usam). Vai para o /arquivo do processo da pessoa.
app.addContentTypeParser("application/octet-stream", { parseAs: "buffer", bodyLimit: 64 * 1024 * 1024 }, (_req, corpo, feito) => feito(null, corpo));

// Ditado do site (o mesmo jeito do assistente do KoreOS, useAssistantSpeech): o navegador grava
// e manda o áudio cru; aqui ele vira texto no Whisper da VM, com a OpenAI de reserva. Nada é
// guardado. Com sessão, até 20 por minuto por pessoa e 25 MB (90 s de fala cabem com folga).
// 90 s de fala (o limite da gravação) dão menos de 1 MB em Opus; 2 MB deixa folga sem virar transcritor de arquivos.
app.addContentTypeParser(/^audio\//, { parseAs: "buffer", bodyLimit: 2 * 1024 * 1024 }, (_req, corpo, feito) => feito(null, corpo));
const ditados = new Map<string, number[]>();
app.post("/api/teo/transcrever", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ message: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ message: "Origem não permitida." });
  const agora = Date.now();
  const recentes = (ditados.get(user.id) ?? []).filter((t) => agora - t < 60_000);
  if (recentes.length >= 20) return reply.code(429).send({ message: "Muitas gravações em sequência. Aguarde um instante." });
  ditados.set(user.id, [...recentes, agora]);
  // Teto diário no banco: a OpenAI custa por minuto. Sem acesso pago (no começo, antes de assinar) o ditado
  // vale para testar; quem paga usa à vontade dentro de um teto alto. Por IP também, contra um script com várias contas.
  const pago = await cobranca.temAcesso(user.id).catch(() => false);
  const ip = ipDoCliente(req);
  // Conta o tamanho do áudio (a OpenAI cobra por minuto), não só os pedidos: ~40 MB por dia são perto
  // de uma hora de fala para quem paga; sem pagar, uns poucos minutos para testar.
  const hoje = async (chave: string) =>
    (await db.query<{ n: number; bytes: number }>("SELECT count(*)::int AS n, COALESCE(sum(bytes), 0)::int AS bytes FROM ditados WHERE chave = $1 AND em > now() - interval '24 hours'", [chave])).rows[0] ?? { n: 0, bytes: 0 };
  const corpo = req.body;
  const tipo = String(req.headers["content-type"] ?? "").split(";")[0].trim();
  if (!Buffer.isBuffer(corpo) || corpo.length < 800 || !tipo.startsWith("audio/")) {
    return reply.code(400).send({ message: "Áudio incompleto. Fale um pouco mais e tente de novo." });
  }
  const daConta = await hoje(`u:${user.id}`);
  const doIp = ip ? await hoje(`ip:${ip}`) : { n: 0, bytes: 0 };
  const teto = pago ? { n: 300, bytes: 40 * 1024 * 1024 } : { n: 15, bytes: 3 * 1024 * 1024 };
  if (daConta.n >= teto.n || daConta.bytes + corpo.length > teto.bytes || doIp.n >= 400 || doIp.bytes + corpo.length > 120 * 1024 * 1024)
    return reply.code(429).send({ message: pago ? "Você usou muito o ditado hoje. Ele volta amanhã." : "O ditado fica livre depois de assinar. Por hoje, digite." });
  // Conta só o áudio que vai mesmo para a transcrição.
  for (const k of [`u:${user.id}`, ip ? `ip:${ip}` : ""]) if (k) await db.query("INSERT INTO ditados (chave, bytes) VALUES ($1, $2)", [k, corpo.length]).catch(() => undefined);
  // Ao contrário do áudio do WhatsApp (fila de fundo, Whisper local primeiro), aqui a pessoa está
  // esperando na tela: a OpenAI responde em 1 a 2 s e o Whisper da VM levou 17 s numa frase
  // (29/11/2026). Então a OpenAI vem primeiro e o local é a reserva.
  const audio = { buffer: corpo, mimetype: tipo };
  const local = process.env.TRANSCRICAO_URL ? { url: process.env.TRANSCRICAO_URL, modelo: process.env.MODELO_TRANSCRICAO || MODELO_TRANSCRICAO_NUVEM } : null;
  const chave = process.env.OPENAI_API_KEY;
  try {
    const text = chave
      ? await transcrever(audio, { modelo: MODELO_TRANSCRICAO_NUVEM, apiKey: chave }).catch((err) => {
          if (!local) throw err;
          req.log.warn({ err: String(err).slice(0, 200) }, "ditado: OpenAI falhou, indo ao Whisper local");
          return transcrever(audio, local);
        })
      : local
        ? await transcrever(audio, local)
        : "";
    if (!chave && !local) return reply.code(503).send({ message: "O ditado ainda não está ligado no servidor." });
    if (!text.trim()) return reply.code(422).send({ message: "Não detectamos sua voz no áudio. Fale mais perto do microfone." });
    return { text: text.trim() };
  } catch (err) {
    req.log.warn({ err: String(err).slice(0, 200) }, "ditado: transcrição falhou");
    return reply.code(502).send({ message: "Não foi possível transcrever agora. Tente de novo." });
  }
});

// Links temporários de arquivo (/t/<assistente>/<token>): sem login nem token no cabeçalho,
// para abrir no celular. Quem confere é o processo da pessoa, pela assinatura com prazo;
// aqui só se acha o processo. Nada fica guardado no caminho.
app.route<{ Params: { assistente: string; token: string } }>({
  method: ["GET", "POST"],
  url: "/t/:assistente/:token",
  handler: async (req, reply) => {
    if (!/^[0-9a-f]{12}$/.test(req.params.assistente)) return reply.code(404).send();
    const a = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [req.params.assistente])).rows[0];
    if (!a || !supervisor.rodando(a.id)) return reply.code(503).type("text/html; charset=utf-8").send("O assistente não está ligado agora.");
    const cabecalhos: Record<string, string> = {};
    for (const h of ["content-type", "x-nome-arquivo"]) {
      const v = req.headers[h];
      if (typeof v === "string") cabecalhos[h] = v;
    }
    const r = await fetch(`http://127.0.0.1:${a.porta}/arquivo/t/${encodeURIComponent(req.params.token)}`, {
      method: req.method,
      headers: cabecalhos,
      body: req.method === "POST" && Buffer.isBuffer(req.body) ? new Uint8Array(req.body) : undefined,
      signal: AbortSignal.timeout(180_000),
    }).catch(() => null);
    if (!r) return reply.code(502).send();
    reply.code(r.status);
    for (const h of ["content-type", "content-disposition", "cache-control"]) {
      const v = r.headers.get(h);
      if (v) reply.header(h, v);
    }
    return reply.send(Buffer.from(await r.arrayBuffer()));
  },
});

async function arquivoDoAssistente(
  req: { headers: Record<string, unknown>; method: string; url: string; body?: unknown; log: { warn(o: object, m: string): void } },
  reply: import("fastify").FastifyReply,
) {
  const acesso = await oauth.acessoDoToken(req.headers.authorization);
  if (!acesso) return reply.code(401).header("WWW-Authenticate", avisoDe401).send({ error: "invalid_token" });
  // Subir arquivo é para mandar junto de uma mensagem: conexão só de leitura não sobe.
  if (req.method === "POST" && acesso.permissao === "ler") return reply.code(403).send({ error: "esta conexão só pode ler" });
  const dono = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [acesso.assistente])).rows[0];
  if (!dono) return reply.code(503).send({ error: "assistente desligado" });
  // Multi WhatsApp (F6): com dois ou mais números, o arquivo é de um deles (cabeçalho X-Teo-Perfil
  // ou ?perfil=, a letra). O id do anexo só vale no número que o guardou: sem perfil, recusa.
  const perfis = (await assistentesDoUsuario(db, dono.user_id)).filter((p) => p.estado === "pareando" || p.estado === "conectado");
  let a = dono;
  if (perfis.length >= 2) {
    const q = new URL(req.url, "http://x").searchParams.get("perfil");
    const h = req.headers["x-teo-perfil"];
    const pedido = String((typeof h === "string" && h) || q || "").trim().toUpperCase();
    const achado = perfis.find((p) => p.perfil_letra === pedido || p.id === pedido.toLowerCase());
    if (!achado)
      return reply.code(400).send({ error: `diga de qual WhatsApp é o arquivo: cabeçalho X-Teo-Perfil com a letra (${perfis.map((p) => `${p.perfil_letra} = ${p.perfil_nome}`).join(", ")})` });
    a = achado;
  }
  if (!supervisor.rodando(a.id)) return reply.code(503).send({ error: "assistente desligado" });
  const cabecalhos: Record<string, string> = { Authorization: `Bearer ${tokenMcpDe(cofre, a.id)}` };
  for (const h of ["content-type", "x-nome-arquivo"]) {
    const v = req.headers[h];
    if (typeof v === "string") cabecalhos[h] = v;
  }
  const r = await fetch(`http://127.0.0.1:${a.porta}${req.url}`, {
    method: req.method,
    headers: cabecalhos,
    body: req.method === "POST" && Buffer.isBuffer(req.body) ? new Uint8Array(req.body) : undefined,
    signal: AbortSignal.timeout(120_000),
  }).catch((err) => {
    req.log.warn({ err: String(err).slice(0, 200) }, "arquivo do assistente não respondeu");
    return null;
  });
  if (!r) return reply.code(502).send();
  reply.code(r.status);
  for (const h of ["content-type", "content-disposition", "cache-control"]) {
    const v = r.headers.get(h);
    if (v) reply.header(h, v);
  }
  return reply.send(Buffer.from(await r.arrayBuffer()));
}
app.post("/arquivo", arquivoDoAssistente);
app.get("/arquivo/:id", arquivoDoAssistente);

app.log.info({ migracoes: aplicadas, email: Boolean(cfg.RESEND_API_KEY), whatsapp: Boolean(evolution) }, "KoreOS Teo no ar");
// ─── Ajustes (item 8 da pesquisa): o que hoje só se configurava conversando com o agente ───
// Lê e grava no schema da pessoa, com as mesmas funções que o assistente usa, num cliente
// do banco preso àquele schema.

/**
 * Consulta no schema de um assistente com o usuário do próprio assistente, não com o do produto.
 * O usuário do produto é superusuário e o do assistente é dono do schema: um processo de
 * assistente comprometido podia plantar um gatilho ou uma view, e o produto, ao mexer ali,
 * rodava o código dele como superusuário (auditoria de 13/12/2026). SET ROLE não bastaria: o
 * código plantado daria RESET ROLE. Uma conexão curta por chamada (rotas de Ajustes, raras).
 */
async function noEsquema<T>(a: Assistente, f: (d: Db) => Promise<T>): Promise<T> {
  if (!/^a_[0-9a-f]{12}$/.test(a.esquema)) throw new Error("schema inválido");
  const c = new pg.Client({ connectionString: urlDoAssistente(cfg.DATABASE_URL, a.esquema, cofre.decifrar(a.senha_db)) });
  await c.connect();
  try {
    await c.query(`SET search_path TO ${a.esquema}`);
    return await f(c as unknown as Db);
  } finally {
    await c.end().catch(() => undefined);
  }
}

async function assistenteDaSessao(req: { headers: Record<string, unknown>; method: string }, reply: import("fastify").FastifyReply) {
  const user = await usuarioDa(req);
  if (!user) return void reply.code(401).send({ erro: "Entre de novo." });
  if (req.method === "POST" && !origemConfere(req)) return void reply.code(403).send({ erro: "Origem não permitida." });
  const a = await perfilDaSessao(req, user.id);
  if (!a || a.estado === "novo") return void reply.code(409).send({ erro: "Conecte o seu WhatsApp antes." });
  return a;
}

app.get("/api/teo/ajustes", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  reply.header("Cache-Control", "no-store");
  return noEsquema(a, async (d) => {
    const [vigias, importantes, pastas, webhook, acoes] = await Promise.all([
      vigiasAbertos(d),
      d.query<{ jid: string; nome: string; importancia: string }>(
        `SELECT c.jid, ${NOME_SQL} AS nome, c.importancia FROM contatos c WHERE c.importancia <> 'normal' AND NOT c.excluido ORDER BY c.importancia, 2`,
      ),
      lerPastas(d),
      webhookAtual(d),
      d.query<{ ferramenta: string; resumo: string; permissao: string; ok: boolean; criado_em: Date }>(
        "SELECT ferramenta, resumo, permissao, ok, criado_em FROM acoes_agente ORDER BY id DESC LIMIT 40",
      ).catch(() => ({ rows: [] as { ferramenta: string; resumo: string; permissao: string; ok: boolean; criado_em: Date }[] })),
    ]);
    return { vigias, importantes: importantes.rows, pastas, webhook, acoes: acoes.rows };
  });
});

// Como o Teo fala com o dono (onboarding e Ajustes): mora no esquema do assistente (voz.ts).
app.get("/api/teo/voz", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  reply.header("Cache-Control", "no-store");
  return noEsquema(a, async (d) => (await lerVoz(d).catch(() => null)) ?? { ...VOZ_PADRAO, atualizado_em: null });
});

app.put<{ Body: Record<string, unknown> }>("/api/teo/voz", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  return noEsquema(a, (d) => gravarVoz(d, req.body ?? {}));
});

// O assistente do produto roda no fuso padrão (FUSO de config.ts): o dia do uso vira nele.
const FUSO_DO_ASSISTENTE = "America/Sao_Paulo";

// Uso das perguntas no grupo do Teo, em % do dia e da semana (franquia.ts), para o card de Ajustes.
app.get("/api/teo/uso", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  reply.header("Cache-Control", "no-store");
  const { plano, pacote_ia } = await cobranca.situacao(a.user_id);
  const direitos = await cobranca.direitos(a.user_id);
  // A franquia é da conta (F6): o uso mostrado soma todos os números.
  const s = await noEsquema(a, (d) => situacaoDoUso(d, FUSO_DO_ASSISTENTE, limitesDosDireitos(direitos), undefined, (desde) => gastoDosOutros(a.id, desde))).catch(() => null);
  return s ? { plano, pacote_ia, ...s } : { plano, pacote_ia, pct_dia: 0, pct_semana: 0, renova_dia: null, renova_semana: null, esgotado: null };
});

app.get<{ Querystring: { busca?: string } }>("/api/teo/ajustes/contatos", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  const termo = String(req.query.busca ?? "").trim();
  if (termo.length < 2) return [];
  return noEsquema(a, async (d) =>
    (await buscarContatos(d, termo, 8)).filter((c) => !c.excluido && !c.grupo && !c.canal).map((c) => ({ jid: c.jid, nome: nomeDe(c), importancia: c.importancia })),
  );
});

app.post<{ Body: { jid?: string; nivel?: string } }>("/api/teo/ajustes/importancia", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  const nivel = req.body?.nivel;
  if (!req.body?.jid || !(nivel === "importante" || nivel === "normal" || nivel === "silenciar")) return reply.code(400).send({ erro: "Pedido inválido." });
  await noEsquema(a, (d) => d.query("UPDATE contatos SET importancia = $2, atualizado_em = now() WHERE jid = $1", [req.body!.jid, nivel]));
  return { ok: true };
});

app.post<{ Body: { id?: number } }>("/api/teo/ajustes/vigia/parar", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  await noEsquema(a, (d) => pararVigia(d, Number(req.body?.id)));
  return { ok: true };
});

app.post<{ Body: Pastas }>("/api/teo/ajustes/pastas", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  const b = req.body ?? {};
  const limpo = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 300) : undefined);
  const pastas: Pastas = {
    padrao: b.padrao === "drive" || b.padrao === "onedrive" ? b.padrao : undefined,
    drive: limpo(b.drive),
    onedrive: limpo(b.onedrive),
    local: limpo(b.local),
    automatico: Boolean(b.automatico),
  };
  if (pastas.automatico && !pastas.padrao) return reply.code(400).send({ erro: "Para salvar sozinho, escolha o destino padrão." });
  await noEsquema(a, (d) => gravarPastas(d, pastas));
  return { ok: true };
});

// Horário de silêncio do número (janela_envio.ts): até quando ele responde sozinho. Por perfil,
// como o resto de Ajustes (assistenteDaSessao lê o perfil escolhido).
app.get("/api/teo/ajustes/silencio", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  reply.header("Cache-Control", "no-store");
  const j = await noEsquema(a, (d) => lerJanela(d));
  return { ...j, texto: janelaEmTexto(j) };
});

app.put<{ Body: { hora_inicio?: unknown; hora_fim?: unknown; dias?: unknown } }>("/api/teo/ajustes/silencio", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const j = validarJanela(req.body ?? {});
  if (typeof j === "string") return reply.code(400).send({ erro: `Não gravei: ${j}.` });
  await noEsquema(a, (d) => gravarJanela(d, j)).catch(() => {
    throw Object.assign(new Error("O Teo deste número ainda está iniciando. Tente de novo em um minuto."), { statusCode: 409 });
  });
  return { ...j, texto: janelaEmTexto(j) };
});

app.post<{ Body: { url?: string } }>("/api/teo/ajustes/webhook", async (req, reply) => {
  const a = await assistenteDaSessao(req, reply);
  if (!a) return;
  const r = await noEsquema(a, (d) => configurarWebhook(d, String(req.body?.url ?? "")));
  if (!r.ok) return reply.code(400).send({ erro: `Não liguei: ${r.motivo}.` });
  reply.header("Cache-Control", "no-store");
  return { segredo: r.segredo };
});

// ─── Cobrança (Asaas do KoreOS) ───────────────────────────────────────────────────

/** Avisa a equipe no Telegram (o mesmo chat dos avisos de deploy do KoreOS): dinheiro a conferir. */
async function avisarEquipe(texto: string): Promise<void> {
  app.log.warn({ texto }, "aviso à equipe");
  if (cfg.TEO_TELEGRAM_BOT_TOKEN && cfg.TEO_EQUIPE_CHAT_ID) await criarTelegram(cfg.TEO_TELEGRAM_BOT_TOKEN, cfg.TEO_EQUIPE_CHAT_ID).enviarTexto(texto).catch(() => undefined);
}

/**
 * O IP de quem pediu, para o antifraude do Asaas (cobrança no cartão). O Teo fica atrás da Cloudflare
 * e de dois proxies: o req.ip seria o do proxy. Só serve ao Asaas: nunca para decidir acesso.
 */
function ipDoCliente(req: { headers: Record<string, unknown>; ip: string }): string | undefined {
  const bruto = String(req.headers["cf-connecting-ip"] ?? req.headers["x-forwarded-for"] ?? req.ip ?? "");
  return bruto.split(",")[0].trim() || undefined;
}

// CPF e número guardados como hash (garantias usadas), com um segredo do cofre.
definirSegredoDoHash(cofre.derivar("garantias-usadas"));

const cobranca = criarCobranca({
  db,
  conferirNoAsaas: true,
  alertar: avisarEquipe,
  apiKey: cfg.ASAAS_API_KEY,
  apiUrl: cfg.ASAAS_API_URL,
  precoCentavos: cfg.TEO_PRECO_CENTAVOS,
  testeDias: cfg.TEO_TESTE_DIAS,
  garantiaDias: cfg.TEO_GARANTIA_DIAS,
  ligada: cobrancaLigada,
  convidados,
  vagas: cfg.TEO_VAGAS,
  vagasFora: cfg.TEO_VAGAS_FORA.split(","),
});

// Indique e ganhe (indicacao.ts): o mês de quem indicou sai quando o indicado pagou e passou a
// garantia sem cancelar. Confere a cada hora.
async function recompensarIndicacoes() {
  const feitas = await recompensarVencidas(db, cfg.TEO_GARANTIA_DIAS, (id) => cobranca.adiarProximaCobranca(id), new Date(), avisarEquipe).catch((err) => {
    app.log.warn({ err: String(err).slice(0, 200) }, "recompensa de indicação falhou");
    return [];
  });
  for (const f of feitas) app.log.info(f, "indicação recompensada");
}
setInterval(() => void recompensarIndicacoes(), 60 * 60_000).unref();

// Conciliação com o Asaas (cobranca.conciliar): pagamento que o webhook perdeu, inadimplência de 2
// dias úteis, plano pedido que começa, diferença de troca pendente e devoluções da garantia. A cada 15 min.
async function conciliarCobranca() {
  const mudaram = await cobranca.conciliar().catch((err) => {
    app.log.warn({ err: String(err).slice(0, 200) }, "conciliação com o Asaas falhou");
    return [] as string[];
  });
  for (const usuario of mudaram) {
    // Plano, pagamento ou garantia mudou: reinicia quem roda (TEO_PLANO novo), sobe o conectado que
    // voltou a ter acesso e para o perfil que deixou de caber. Sem acesso, quem para é o vigia (com aviso).
    if (await cobranca.temAcesso(usuario).catch(() => false)) await sincronizarPerfis(usuario, { reiniciar: true, subir: "conectado" }).catch((err) => app.log.warn({ usuario, err: String(err).slice(0, 200) }, "perfis não sincronizaram"));
  }
}
setInterval(() => void conciliarCobranca(), 15 * 60_000).unref();

// O Teo avisa no grupo antes de parar (Lucas, 29/11/2026): quem cancelou, nos 3 últimos dias do
// período; quem não pagou, durante os 2 dias de tolerância, com o dia em que para. Um aviso por dia,
// pela central (o grupo 🤖 Teo primeiro): ela é do produto e entrega mesmo com o assistente parado.
async function avisarFimDoAcesso() {
  if (!cobrancaLigada) return;
  const r = await db.query<{ usuario_id: string; status: string; pago_ate: Date; fatura_url: string | null; assistente: string }>(
    `SELECT a.usuario_id, a.status, a.pago_ate, a.fatura_url, s.id AS assistente
       FROM assinaturas a JOIN assistentes s ON s.user_id = a.usuario_id AND s.principal
      WHERE NOT a.isento AND a.pago_ate IS NOT NULL AND s.estado = 'conectado'
        AND a.pago_ate + make_interval(days => $1::int) > now()
        AND (a.status = 'cancelada' AND a.pago_ate < now() + interval '3 days' OR a.status = 'atrasada' OR a.status = 'ativa' AND a.pago_ate < now() - interval '12 hours')
        AND (a.aviso_fim_em IS NULL OR a.aviso_fim_em < (now() AT TIME ZONE 'America/Sao_Paulo')::date)`,
    [TOLERANCIA_DIAS],
  );
  const dia = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit" });
  for (const x of r.rows) {
    const ajustes = `${cfg.URL_PUBLICA.replace(/\/+$/, "")}/ajustes`;
    const texto =
      x.status === "cancelada"
        ? `📅 A sua assinatura do Teo termina ${dia(new Date(x.pago_ate))}. Depois disso eu paro de ler e de avisar. Se quiser continuar: ${ajustes}`
        : `⚠️ O pagamento do Teo não caiu. Eu paro ${dia(new Date(new Date(x.pago_ate).getTime() + TOLERANCIA_DIAS * 86400_000))}. Para eu seguir ligado, pague aqui: ${x.fatura_url ?? ajustes}`;
    const canais = await central.entregar(x.assistente, { texto }).catch(() => [] as string[]);
    if (canais.length) await db.query("UPDATE assinaturas SET aviso_fim_em = (now() AT TIME ZONE 'America/Sao_Paulo')::date WHERE usuario_id = $1", [x.usuario_id]);
  }
}
setInterval(() => void avisarFimDoAcesso().catch((err) => app.log.warn({ err: String(err).slice(0, 200) }, "aviso de fim do acesso falhou")), 60 * 60_000).unref();
setTimeout(() => void recompensarIndicacoes(), 60_000).unref();

// Indique e ganhe: o link e os números de quem indica, e o registro de quem chegou pelo link.
app.get("/api/teo/indicacao", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  reply.header("Cache-Control", "no-store");
  return situacaoDaIndicacao(db, user.id, user.name, cfg.URL_PUBLICA);
});

app.post<{ Body: { codigo?: unknown } }>("/api/teo/indicacao", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const codigo = String(req.body?.codigo ?? "").slice(0, 40);
  if (!/^[A-Za-z0-9]{4,20}$/.test(codigo)) return reply.code(400).send({ ok: false, motivo: "codigo_invalido" });
  const r = await registrarIndicado(db, user.id, codigo);
  req.log.info({ usuario: user.id, ok: r.ok, motivo: r.ok ? undefined : r.motivo }, "indicação");
  if (r.ok) await sincronizarPerfis(user.id, { subir: "conectado" });
  return r;
});

async function acessoDoAssistente(id: string): Promise<boolean> {
  const r = await db.query<{ user_id: string }>("SELECT user_id FROM assistentes WHERE id = $1", [id]);
  return r.rows[0] ? cobranca.temAcesso(r.rows[0].user_id) : false;
}

app.get("/api/teo/assinatura", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  reply.header("Cache-Control", "no-store");
  return cobranca.situacao(user.id);
});

// Quanto a troca de plano (ou o pacote) custa hoje: a diferença proporcional, para a tela mostrar
// antes de a pessoa confirmar.
app.get<{ Querystring: { plano?: string; ciclo?: string; pacote?: string; extras?: string } }>("/api/teo/assinatura/previa", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  reply.header("Cache-Control", "no-store");
  const pacote = req.query.pacote === undefined ? undefined : req.query.pacote === "1";
  const extras = req.query.extras === undefined ? undefined : Number(req.query.extras);
  const r = await cobranca.previaDaTroca(user.id, req.query.plano, req.query.ciclo, pacote, extras).catch(() => null);
  return r ?? reply.code(400).send({ erro: "Plano inválido." });
});

// Checkout dentro do Teo (como o do KoreOS): cartão, Pix ou boleto. O corpo traz o cartão: ele
// vai ao Asaas e não é gravado nem logado (o log do Fastify leva só método e caminho).
/**
 * Recusas de cartão por conta e por IP (em memória: reiniciar zera). Sem limite, o checkout servia para
 * testar cartão roubado na conta do Asaas, que é a mesma do KoreOS (risco de bloqueio e de chargeback).
 */
const LIMITE_RECUSAS_HORA = 5;
async function recusasRecentes(chave: string): Promise<number> {
  const r = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM recusas_cartao WHERE chave = $1 AND em > now() - interval '1 hour'", [chave]);
  return r.rows[0]?.n ?? 0;
}

app.post<{ Body: Record<string, unknown> }>("/api/teo/assinatura/assinar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ code: "SEM_SESSAO", message: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ code: "ORIGEM", message: "Origem não permitida." });
  if (!cfg.ASAAS_API_KEY) return reply.code(503).send({ code: "SEM_COBRANCA", message: "A cobrança ainda não está ligada." });
  const b = req.body ?? {};
  const ip = ipDoCliente(req) ?? "";
  if (String(b.forma ?? "") === "CREDIT_CARD") {
    // Cartão só com o e-mail confirmado (Pix e boleto não, que não servem para testar cartão).
    if (!user.emailVerified)
      return reply.code(403).send({ code: "EMAIL_NAO_CONFIRMADO", message: "Confirme o seu e-mail para pagar com cartão (mandamos um link). Pix e boleto já funcionam." });
    if ((await recusasRecentes(`u:${user.id}`)) >= LIMITE_RECUSAS_HORA || (ip && (await recusasRecentes(`ip:${ip}`)) >= LIMITE_RECUSAS_HORA))
      return reply.code(429).send({ code: "MUITAS_RECUSAS", message: "Muitas tentativas com cartão recusado. Tente de novo em uma hora, ou pague por Pix." });
  }
  // Assinar um plano com menos números do que os ligados: a mesma recusa da troca de plano (F2/F5).
  if (b.plano !== undefined && ehPlano(String(b.plano))) {
    const recusa = await recusaPorNumeros(user.id, String(b.plano) as Plano);
    if (recusa) return reply.code(409).send(recusa);
  }
  const r = await cobranca.assinar(
    { id: user.id, nome: user.name, email: user.email },
    {
      forma: String(b.forma ?? "") as PedidoDeAssinatura["forma"],
      plano: b.plano === undefined ? undefined : (String(b.plano) as PedidoDeAssinatura["plano"]),
      ciclo: b.ciclo === undefined ? undefined : (String(b.ciclo) as PedidoDeAssinatura["ciclo"]),
      documento: typeof b.cpfCnpj === "string" ? b.cpfCnpj : undefined,
      cartao: (b.cartao ?? undefined) as PedidoDeAssinatura["cartao"],
      titular: (b.titular ?? undefined) as PedidoDeAssinatura["titular"],
      remoteIp: ip || undefined,
      cupom: typeof b.cupom === "string" ? b.cupom : undefined,
    },
  );
  reply.header("Cache-Control", "no-store");
  if (!r.ok) {
    if (r.code === "CARTAO_RECUSADO")
      for (const chave of [`u:${user.id}`, ip ? `ip:${ip}` : ""]) if (chave) await db.query("INSERT INTO recusas_cartao (chave) VALUES ($1)", [chave]).catch(() => undefined);
    req.log.warn({ usuario: user.id, code: r.code }, "checkout do Teo recusado");
    return reply.code(r.status).send({ code: r.code, message: r.message });
  }
  req.log.info({ usuario: user.id, forma: r.forma, situacao: r.situacao }, "checkout do Teo");
  return r;
});

// Medição do site (medicao.ts): visita, clique e cadastro, sem cookie de terceiros. Público (o site
// manda antes do login); a conta só entra no "cadastro", pela sessão. Responde 204 sempre: quem manda
// lixo não aprende nada.
app.post<{ Body: Record<string, unknown> }>("/api/teo/medir", async (req, reply) => {
  if (!origemConfere(req)) return reply.code(204).send();
  const corpo = req.body && typeof req.body === "object" ? req.body : {};
  const user = corpo.evento === "cadastro" ? await usuarioDa(req) : null;
  await registrarEvento(db, corpo, user?.id ?? null).catch((err) => req.log.warn({ err }, "medição do site"));
  return reply.code(204).send();
});
// Os ids do GA4 e do pixel (públicos por natureza: vão no HTML de qualquer site que os usa).
app.get("/api/teo/medicao/config", async (_req, reply) => {
  reply.header("Cache-Control", "public, max-age=300");
  return { ga: cfg.TEO_GA_ID ?? null, pixel: cfg.TEO_META_PIXEL_ID ?? null };
});
app.get<{ Querystring: { dias?: string } }>("/api/teo/admin/funil", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  reply.header("Cache-Control", "no-store");
  return funil(db, Number(req.query.dias ?? 30));
});

// Os planos com a promoção do dia, sem login: o site mostra o preço de fundador antes do cadastro
// (lançamento, 30/11/2026), e quantas vagas da turma sobram. Preço e vagas são públicos; nada de
// conta, cupom ou assinatura sai daqui.
app.get("/api/teo/catalogo", async (_req, reply) => {
  await cobranca.precos.atualizar();
  reply.header("Cache-Control", "public, max-age=60");
  const restantes = await cobranca.vagasRestantes();
  return { planos: cobranca.precos.catalogoComPromocao(), vagas: restantes === null ? null : { total: cfg.TEO_VAGAS, restantes } };
});

// Confere o cupom antes de pagar: o valor com desconto e por quanto tempo (o checkout confere de novo).
const conferidasDeCupom = new Map<string, number[]>();
app.get<{ Querystring: { codigo?: string; plano?: string; ciclo?: string; forma?: string } }>("/api/teo/cupom", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ code: "SEM_SESSAO", message: "Entre de novo." });
  // Sem isto, dava para descobrir códigos por tentativa.
  const agora = Date.now();
  const recentes = (conferidasDeCupom.get(user.id) ?? []).filter((t) => agora - t < 600_000);
  if (recentes.length >= 15) return reply.code(429).send({ code: "MUITAS_TENTATIVAS", message: "Muitas tentativas. Tente de novo em alguns minutos." });
  conferidasDeCupom.set(user.id, [...recentes, agora]);
  reply.header("Cache-Control", "no-store");
  const r = await cobranca.conferirCupom(user.id, req.query.codigo, req.query.plano, req.query.ciclo, req.query.forma);
  return r.ok ? r : reply.code(400).send({ code: r.code, message: r.message });
});

app.post<{ Body: { motivo?: unknown; reembolso?: unknown } }>("/api/teo/assinatura/cancelar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  let r: Awaited<ReturnType<typeof cobranca.cancelar>>;
  try {
    // Reembolso só se a pessoa escolheu (e se ainda está nos dias da garantia).
    r = await cobranca.cancelar(user.id, user.email, { reembolso: req.body?.reembolso === true });
  } catch (err) {
    if (err instanceof TrocaEmAndamento) return reply.code(409).send({ erro: err.message });
    req.log.warn({ err: String(err).slice(0, 200) }, "cancelamento falhou");
    return reply.code(502).send({ erro: "Não consegui cancelar agora. Nada foi mudado: tente de novo em instantes." });
  }
  // O motivo (opcional, do diálogo de cancelar) fica no log para a equipe ler.
  const motivo = String(req.body?.motivo ?? "").trim().slice(0, 500);
  req.log.info({ usuario: user.id, garantia: r.garantia, motivo: motivo || undefined }, "assinatura do Teo cancelada");
  // Na garantia o acesso acaba na hora: todos os números da conta param (a memória fica).
  if (r.garantia) for (const a of await assistentesDoUsuario(db, user.id)) supervisor.parar(a.id);
  // Boleto (ou estorno recusado) dentro da garantia: a equipe devolve por Pix.
  if (r.manual.length) {
    const texto = `💸 Teo: reembolso manual da garantia para ${user.email}: ${r.manual.map((m) => `${m.id} (R$ ${m.valor})`).join(", ")}. Devolver por Pix ou pelo painel do Asaas.`;
    req.log.warn({ usuario: user.id, cobrancas: r.manual.map((m) => m.id) }, "reembolso manual pendente");
    if (cfg.TEO_TELEGRAM_BOT_TOKEN && cfg.TEO_EQUIPE_CHAT_ID)
      await criarTelegram(cfg.TEO_TELEGRAM_BOT_TOKEN, cfg.TEO_EQUIPE_CHAT_ID).enviarTexto(texto).catch(() => undefined);
  }
  return r;
});

// Troca de plano ou de ciclo (planos.ts). O assistente reinicia para pegar a franquia e o
// cérebro do plano novo (TEO_PLANO).
app.post<{ Body: { plano?: unknown; ciclo?: unknown } }>("/api/teo/assinatura/plano", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ code: "SEM_SESSAO", message: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ code: "ORIGEM", message: "Origem não permitida." });
  // Descer para um plano com menos números (multi WhatsApp, decisão 5 do plano): recusa até a pessoa
  // desconectar o excedente, em vez de escolher por ela qual número para.
  if (ehPlano(req.body?.plano)) {
    const recusa = await recusaPorNumeros(user.id, req.body.plano);
    if (recusa) return reply.code(409).send(recusa);
  }
  const r = await cobranca.trocarPlano(user.id, req.body?.plano, req.body?.ciclo, { remoteIp: ipDoCliente(req) }).catch((err) => {
    req.log.warn({ err: String(err).slice(0, 200) }, "troca de plano falhou");
    return erroDeCobranca(err, "Não consegui trocar");
  });
  if (!r.ok) return reply.code(r.status).send({ code: r.code, message: r.message });
  req.log.info({ usuario: user.id, plano: r.plano, ciclo: r.ciclo }, "plano do Teo trocado");
  await reiniciarNoPlanoNovo(user.id);
  return r;
});

// Pacote "Teo responde no WhatsApp" (Solo e Duo; planos.ts): liga ou desliga, e o assistente
// reinicia para o Teo passar a responder (ou voltar ao link do agente) no grupo.
app.post<{ Body: { ativo?: unknown } }>("/api/teo/assinatura/pacote", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ code: "SEM_SESSAO", message: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ code: "ORIGEM", message: "Origem não permitida." });
  const r = await cobranca.ligarPacote(user.id, req.body?.ativo === true, { remoteIp: ipDoCliente(req) }).catch((err) => {
    req.log.warn({ err: String(err).slice(0, 200) }, "pacote falhou");
    return erroDeCobranca(err, "Não consegui mudar");
  });
  if (!r.ok) return reply.code(r.status).send({ code: r.code, message: r.message });
  req.log.info({ usuario: user.id, pacote: r.pacote_ia }, "pacote do Teo mudou");
  await reiniciarNoPlanoNovo(user.id);
  return r;
});

// Números extras de WhatsApp (Multi WhatsApp F7): comprar cobra o proporcional do período, como o pacote;
// diminuir com mais números ligados do que o novo limite é recusado (a mesma regra da troca de plano).
app.post<{ Body: { quantos?: unknown } }>("/api/teo/assinatura/numero-extra", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ code: "SEM_SESSAO", message: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ code: "ORIGEM", message: "Origem não permitida." });
  const quantos = Number(req.body?.quantos);
  const atuais = (await db.query<{ n: number }>("SELECT numeros_extras AS n FROM assinaturas WHERE usuario_id = $1", [user.id])).rows[0]?.n ?? 0;
  if (Number.isInteger(quantos) && quantos < atuais) {
    const novoLimite = (await limiteDeNumeros(db, user.id)) - (atuais - quantos);
    const ligados = (await assistentesDoUsuario(db, user.id)).filter((a) => a.estado === "conectado" || a.estado === "pareando");
    if (ligados.length > novoLimite) {
      const sobra = ligados.length - novoLimite;
      return reply.code(409).send({
        code: "NUMEROS_DEMAIS",
        message: `Com ${quantos} ${quantos === 1 ? "número extra" : "números extras"}, a conta fica com ${novoLimite} ${novoLimite === 1 ? "número" : "números"}, e tem ${ligados.length} ligados. Desconecte ${sobra === 1 ? "um deles" : `${sobra} deles`} antes.`,
      });
    }
  }
  const r = await cobranca.mudarNumerosExtras(user.id, quantos, { remoteIp: ipDoCliente(req) }).catch((err) => {
    req.log.warn({ err: String(err).slice(0, 200) }, "número extra falhou");
    return erroDeCobranca(err, "Não consegui mudar");
  });
  if (!r.ok) return reply.code(r.status).send({ code: r.code, message: r.message });
  req.log.info({ usuario: user.id, extras: r.numeros_extras }, "números extras do Teo mudaram");
  // O limite novo vale já: o número que estava fora do plano sobe, e os outros leem os direitos novos.
  await reiniciarNoPlanoNovo(user.id);
  return r;
});

/** Os perfis rodando reiniciam para pegar o TEO_PLANO novo (franquia e cérebro); o que deixou de caber para. */
async function reiniciarNoPlanoNovo(usuarioId: string): Promise<void> {
  await sincronizarPerfis(usuarioId, { reiniciar: true });
}

/** A troca para `plano` deixaria números ligados demais? Devolve a recusa, ou null. */
async function recusaPorNumeros(usuarioId: string, plano: Plano): Promise<{ code: string; message: string } | null> {
  const limite = await limiteDeNumeros(db, usuarioId, plano);
  // Só a troca que diminui o limite: a de ciclo, ou para um plano igual ou maior, nunca é recusada.
  if (limite >= (await limiteDeNumeros(db, usuarioId))) return null;
  const ligados = (await assistentesDoUsuario(db, usuarioId)).filter((a) => a.estado === "conectado" || a.estado === "pareando");
  if (ligados.length <= limite) return null;
  const sobra = ligados.length - limite;
  return {
    code: "NUMEROS_DEMAIS",
    message: `O plano ${PLANOS[plano].nome} tem ${limite} ${limite === 1 ? "número" : "números"} de WhatsApp, e a sua conta tem ${ligados.length} ligados. Desconecte ${sobra === 1 ? "um deles" : `${sobra} deles`} antes de trocar.`,
  };
}

/**
 * Deixa rodando exatamente os perfis da conta que podem (multi WhatsApp, F2; `planoDosPerfis`): com
 * acesso, cabendo no plano e pareando ou conectados. Para quem não pode, avisando uma vez por conta;
 * com `reiniciar`, reinicia quem já rodava (ambiente novo); com `subir`, sobe quem está parado no
 * estado pedido. O principal sempre cabe: ao descer de plano, é o segundo número que para.
 */
async function sincronizarPerfis(usuarioId: string, o: { reiniciar?: boolean; subir?: "conectado" | "pareando_ou_conectado"; avisar?: boolean } = {}) {
  const perfis = await assistentesDoUsuario(db, usuarioId);
  if (!perfis.length) return;
  // Sem catch: um soluço do banco aqui não pode virar "sem assinatura" (parar e avisar quem paga). O
  // erro sobe, quem chamou registra, e os perfis ficam como estão até a próxima volta.
  const acesso = await cobranca.temAcesso(usuarioId);
  const limite = await limiteDeNumeros(db, usuarioId);
  const p = planoDosPerfis(perfis, { limite, acesso, rodando: supervisor.rodando });
  const principal = perfis.find((a) => a.principal) ?? perfis[0]!;
  if (p.parar.length) {
    const foraDoPlano = p.parar.filter((a) => acesso && p.fora.some((f) => f.id === a.id));
    for (const a of p.parar) supervisor.parar(a.id);
    // warn: entra no registro e alerta (o Teo do Heber parou assim sem ninguém saber, 01/12).
    if (!acesso) app.log.warn({ assistentes: p.parar.map((a) => a.id) }, "assistente parado: sem assinatura");
    if (foraDoPlano.length) app.log.warn({ assistentes: foraDoPlano.map((a) => a.id), limite }, "perfil parado: fora do plano");
    // Um aviso só por conta, pelo principal (é ele que tem o grupo 🤖 Teo e os canais).
    if (o.avisar !== false) {
      const texto = !acesso
        ? `O Teo está sem assinatura ativa. Para ele voltar a ler e avisar, assine em ${origem}/ajustes.`
        : foraDoPlano.length
          ? `📵 O seu plano tem ${limite} ${limite === 1 ? "número" : "números"} de WhatsApp, então ${foraDoPlano.map((a) => a.perfil_nome).join(", ")} ficou desligado (a memória fica). Para ligar de novo, troque de plano em ${origem}/ajustes.`
          : null;
      if (texto) await central.entregar(principal.id, { texto }).catch(() => []);
    }
  }
  for (const a of p.rodar) {
    if (supervisor.rodando(a.id)) {
      if (o.reiniciar) {
        supervisor.parar(a.id);
        await supervisor.iniciar(a);
      }
    } else if (o.subir === "pareando_ou_conectado" || (o.subir === "conectado" && a.estado === "conectado")) await supervisor.iniciar(a);
  }
}

/** Os ids dos perfis que podem rodar agora (para subir tudo na partida do produto). */
async function perfisQuePodemRodar(usuarioId: string): Promise<Set<string>> {
  const perfis = await assistentesDoUsuario(db, usuarioId);
  const acesso = await cobranca.temAcesso(usuarioId).catch(() => false);
  const limite = acesso ? await limiteDeNumeros(db, usuarioId) : 1;
  return new Set(planoDosPerfis(perfis, { limite, acesso, rodando: () => false }).rodar.map((a) => a.id));
}

// Admin do KoreOS (aba Teo), servidor a servidor com TEO_ADMIN_TOKEN: a chave fica no servidor
// do admin (Vercel), nunca no navegador. Chave errada responde 404 (não anuncia a rota).
/** Quem fez a mudança no admin (o admin manda o e-mail no cabeçalho; só para o registro). */
function quemNoAdmin(req: { headers: Record<string, unknown> }): string {
  return String(req.headers["x-admin-email"] ?? "admin").slice(0, 120);
}

function adminConfere(req: { headers: Record<string, unknown> }): boolean {
  const esperado = Buffer.from(cfg.TEO_ADMIN_TOKEN ?? "");
  const recebido = Buffer.from(String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, ""));
  return Boolean(esperado.length) && recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

// Devoluções que a equipe faz à mão (boleto, estorno negado) e as que esperam autorização no Asaas.
// Avisos e erros do registro (registro.ts), por assistente e período: o que antes pedia ssh e grep.
// ?assistente=<id>&desde=<ISO>&ate=<ISO>&nivel=40|50&busca=<texto da msg>&limite=200
app.get<{ Querystring: Record<string, string | undefined> }>("/api/teo/admin/erros", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  const q = req.query;
  const data = (s?: string) => (s && !Number.isNaN(Date.parse(s)) ? new Date(s) : undefined);
  reply.header("Cache-Control", "no-store");
  return consultarEventos(db, {
    assistente: q.assistente && /^[0-9a-f]{12}$/.test(q.assistente) ? q.assistente : undefined,
    desde: data(q.desde) ?? new Date(Date.now() - 24 * 3600_000),
    ate: data(q.ate),
    nivelMinimo: q.nivel === "50" ? 50 : 40,
    busca: q.busca?.slice(0, 100) || undefined,
    limite: Number(q.limite) || undefined,
  });
});

app.get("/api/teo/admin/devolucoes", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  return { devolucoes: await cobranca.devolucoesPendentes() };
});
app.post<{ Params: { pagamento: string } }>("/api/teo/admin/devolucoes/:pagamento/devolvido", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  const ok = await cobranca.marcarDevolvido(req.params.pagamento);
  return ok ? { ok: true } : reply.code(404).send({ code: "NAO_ACHEI", message: "Não há devolução manual pendente com esse id." });
});

// Preço, promoção, cupom e direitos (como no admin do KoreOS): o preço cheio e os recursos de cada
// plano são do código; a promoção, os cupons e o ajuste de cada conta, do admin.
app.get("/api/teo/admin/catalogo", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  reply.header("Cache-Control", "no-store");
  return { promocoes: await cobranca.precos.listarPromocoes(), recursos: RECURSOS, planos: recursosDoCatalogo() };
});
app.put<{ Params: { plano: string }; Body: Record<string, unknown> }>("/api/teo/admin/promocoes/:plano", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  if (!ehPlano(req.params.plano)) return reply.code(400).send({ code: "PLANO_INVALIDO", message: "Plano inválido." });
  const r = await cobranca.precos.salvarPromocao(req.params.plano, req.body ?? {}, quemNoAdmin(req));
  if (!r.ok) return reply.code(400).send({ code: "PROMOCAO_INVALIDA", message: r.erro });
  req.log.info({ plano: req.params.plano, quem: quemNoAdmin(req) }, "promoção do Teo salva");
  return { promocoes: await cobranca.precos.listarPromocoes() };
});
app.get("/api/teo/admin/cupons", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  reply.header("Cache-Control", "no-store");
  return { cupons: await cobranca.precos.listarCupons() };
});
app.post<{ Body: Record<string, unknown> }>("/api/teo/admin/cupons", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  const r = await cobranca.precos.criarCupom(req.body ?? {}, quemNoAdmin(req));
  if (!r.ok) return reply.code(400).send({ code: "CUPOM_INVALIDO", message: r.erro });
  req.log.info({ codigo: r.cupom.codigo, quem: quemNoAdmin(req) }, "cupom do Teo criado");
  return { cupom: r.cupom };
});
app.patch<{ Params: { codigo: string }; Body: Record<string, unknown> }>("/api/teo/admin/cupons/:codigo", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  const r = await cobranca.precos.alterarCupom(req.params.codigo, req.body ?? {});
  if (!r.ok) return reply.code(r.status ?? 400).send({ code: "CUPOM_INVALIDO", message: r.erro });
  req.log.info({ codigo: r.cupom.codigo, quem: quemNoAdmin(req) }, "cupom do Teo alterado");
  return { cupom: r.cupom };
});
app.get<{ Params: { usuario: string } }>("/api/teo/admin/assinantes/:usuario/direitos", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  reply.header("Cache-Control", "no-store");
  const existe = await db.query('SELECT 1 FROM "user" WHERE id = $1', [req.params.usuario]);
  if (!existe.rowCount) return reply.code(404).send({ code: "SEM_CONTA", message: "Conta não encontrada." });
  return { direitos: await cobranca.direitos(req.params.usuario), ajuste: await cobranca.ajusteDeDireitos(req.params.usuario), recursos: RECURSOS };
});
app.put<{ Params: { usuario: string }; Body: { recursos?: unknown; limites?: unknown; nota?: unknown } }>("/api/teo/admin/assinantes/:usuario/direitos", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  const existe = await db.query('SELECT 1 FROM "user" WHERE id = $1', [req.params.usuario]);
  if (!existe.rowCount) return reply.code(404).send({ code: "SEM_CONTA", message: "Conta não encontrada." });
  // Só o que existe: recurso true/false (ausente segue o plano) e limite em dólares de 0 a 50 (ausente segue o plano).
  const recursos: NonNullable<AjusteDeDireitos["recursos"]> = {};
  for (const [k, v] of Object.entries((req.body?.recursos ?? {}) as Record<string, unknown>)) if (ehRecurso(k) && typeof v === "boolean") recursos[k] = v;
  const limites: NonNullable<AjusteDeDireitos["limites"]> = {};
  for (const k of ["iaDiaUsd", "iaSemanaUsd"] as const) {
    const v = (req.body?.limites as Record<string, unknown> | undefined)?.[k];
    if (v === undefined || v === null || v === "") continue;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 50) return reply.code(400).send({ code: "LIMITE_INVALIDO", message: "Limite de IA: de 0 a 50 dólares." });
    limites[k] = n;
  }
  // Números de WhatsApp (multi WhatsApp): inteiro de 1 ao teto. A tela que não manda o campo não
  // apaga o que já estava liberado.
  const nBruto = (req.body?.limites as Record<string, unknown> | undefined)?.numeros;
  if (nBruto !== undefined && nBruto !== null && nBruto !== "") {
    const n = Number(nBruto);
    if (!Number.isInteger(n) || n < 1 || n > MAX_NUMEROS_POR_CONTA)
      return reply.code(400).send({ code: "LIMITE_INVALIDO", message: `Números de WhatsApp: de 1 a ${MAX_NUMEROS_POR_CONTA}.` });
    limites.numeros = n;
  } else {
    const atual = (await db.query<{ limites: AjusteDeDireitos["limites"] }>("SELECT limites FROM direitos_conta WHERE usuario_id = $1", [req.params.usuario])).rows[0]?.limites;
    if (typeof atual?.numeros === "number") limites.numeros = atual.numeros;
  }
  const nota = req.body?.nota ? String(req.body.nota).slice(0, 200) : null;
  const direitos = await cobranca.ajustarDireitos(req.params.usuario, { recursos, limites }, nota, quemNoAdmin(req));
  req.log.info({ usuario: req.params.usuario, quem: quemNoAdmin(req) }, "direitos do Teo ajustados pelo admin");
  // O assistente rodando reinicia para pegar os direitos novos (cérebro e franquia).
  await reiniciarNoPlanoNovo(req.params.usuario);
  return { direitos };
});

app.get("/api/teo/admin/assinantes", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  reply.header("Cache-Control", "no-store");
  return cobranca.painel();
});

// Troca de plano pelo admin do KoreOS (aba Teo → Contas). Mesma regra da tela da pessoa:
// isento troca na hora; quem paga tem o Asaas atualizado a partir da próxima cobrança.
app.post<{ Params: { usuario: string }; Body: { plano?: unknown; ciclo?: unknown } }>("/api/teo/admin/assinantes/:usuario/plano", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  const existe = await db.query('SELECT 1 FROM "user" WHERE id = $1', [req.params.usuario]);
  if (!existe.rowCount) return reply.code(404).send({ code: "SEM_CONTA", message: "Conta não encontrada." });
  // A mesma trava da tela da pessoa: o admin não desce de plano uma conta com números demais ligados.
  if (ehPlano(req.body?.plano)) {
    const recusa = await recusaPorNumeros(req.params.usuario, req.body.plano);
    if (recusa) return reply.code(409).send(recusa);
  }
  // Pelo admin, a troca não cobra o cliente (nem o proporcional): o valor novo vale na renovação.
  const r = await cobranca.trocarPlano(req.params.usuario, req.body?.plano, req.body?.ciclo, { cobrar: false }).catch((err) => {
    req.log.warn({ err: String(err).slice(0, 200) }, "troca de plano pelo admin falhou");
    return erroDeCobranca(err, "O Asaas não aceitou a troca");
  });
  if (!r.ok) return reply.code(r.status).send({ code: r.code, message: r.message });
  req.log.info({ usuario: req.params.usuario, plano: r.plano, ciclo: r.ciclo }, "plano do Teo trocado pelo admin");
  await reiniciarNoPlanoNovo(req.params.usuario);
  return r;
});

// Frota de números (aba Teo → Números do Teo): listar, cadastrar, parear, capacidade, aposentar
// e passar um cliente para outro número.
app.get("/api/teo/admin/frota", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  reply.header("Cache-Control", "no-store");
  const [numeros, pendentes] = await Promise.all([
    frota.lista(),
    db.query<{ id: string; nome: string; grupo_erro: string | null; grupo_tentado_em: Date | null }>(
      "SELECT id, nome, grupo_erro, grupo_tentado_em FROM assistentes WHERE estado = 'conectado' AND grupo_teo IS NULL ORDER BY criado_em",
    ),
  ]);
  return { numeros, sem_grupo: pendentes.rows, evolution: Boolean(evolution) };
});

app.post<{ Body: { apelido?: string } }>("/api/teo/admin/frota", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  try {
    return { id: await frota.novo(String(req.body?.apelido ?? "")) };
  } catch (err) {
    return reply.code(502).send({ erro: String((err as Error).message ?? err).slice(0, 200) });
  }
});

app.post<{ Params: { id: string }; Body: { numero?: string; modo?: string } }>("/api/teo/admin/frota/:id/parear", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  try {
    return req.body?.modo === "qr"
      ? { qr: await frota.qr(req.params.id, String(req.body?.numero ?? "")) }
      : { codigo: await frota.parear(req.params.id, String(req.body?.numero ?? "")) };
  } catch (err) {
    return reply.code(400).send({ erro: String((err as Error).message ?? err).slice(0, 200) });
  }
});

app.post<{ Params: { id: string }; Body: { capacidade?: number } }>("/api/teo/admin/frota/:id/capacidade", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  await frota.mudarCapacidade(req.params.id, Number(req.body?.capacidade ?? 35));
  return { ok: true };
});

app.post<{ Params: { id: string } }>("/api/teo/admin/frota/:id/aposentar", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  try {
    return await frota.aposentar(req.params.id);
  } catch (err) {
    return reply.code(400).send({ erro: String((err as Error).message ?? err).slice(0, 200) });
  }
});

app.post<{ Body: { assistente?: string; para?: string } }>("/api/teo/admin/frota/remanejar", async (req, reply) => {
  if (!adminConfere(req)) return reply.code(404).send();
  const a = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [String(req.body?.assistente ?? "")])).rows[0];
  if (!a) return reply.code(404).send({ erro: "Cliente não encontrado." });
  try {
    return { numero: await frota.remanejar(a, req.body?.para || undefined) };
  } catch (err) {
    return reply.code(400).send({ erro: String((err as Error).message ?? err).slice(0, 200) });
  }
});

// Webhook do Asaas (configurado na conta do KoreOS com o token ASAAS_WEBHOOK_TOKEN). Evento que
// falhou ao aplicar responde 500, para o Asaas reenviar (a marca do evento já foi tirada): um 200
// ali perderia um pagamento de vez. O Asaas só pausa a fila depois de muitos erros seguidos.
app.post<{ Body: Record<string, unknown> }>("/api/teo/asaas/webhook", async (req, reply) => {
  const recebido = Buffer.from(String(req.headers["asaas-access-token"] ?? ""));
  const esperado = Buffer.from(cfg.ASAAS_WEBHOOK_TOKEN ?? "");
  if (!esperado.length || recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) return reply.code(401).send();
  try {
    const r = await cobranca.webhook(req.body as never);
    if (r) {
      // Pagou: sobe o que está conectado e parado. O pagamento ativou o plano pedido no checkout: os
      // perfis rodando reiniciam nele (e o que deixou de caber para).
      if (r.acesso || r.planoMudou) await sincronizarPerfis(r.usuario, { reiniciar: Boolean(r.planoMudou), subir: r.acesso ? "conectado" : undefined });
      req.log.info({ usuario: r.usuario, acesso: r.acesso }, "evento do Asaas aplicado");
    }
  } catch (err) {
    req.log.warn({ err: String(err).slice(0, 200) }, "evento do Asaas falhou");
    return reply.code(500).send({ ok: false });
  }
  return { ok: true };
});

// ─── E-mail por encaminhamento (entrada_email.ts) ─────────────────────────────────────

/** O e-mail encaminhado vai para o processo da pessoa, com o token dela. */
async function entregarEmail(id: string, e: EmailParaAssistente) {
  const a = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [id])).rows[0];
  if (!a || !supervisor.rodando(a.id)) return;
  const r = await fetch(`http://127.0.0.1:${a.porta}/interno/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenMcpDe(cofre, a.id)}` },
    body: JSON.stringify(e),
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`assistente ${r.status}`);
}

app.post<{ Params: { token: string }; Body: { type?: string; data?: Record<string, unknown> } }>("/api/teo/resend/entrada/:token", async (req, reply) => {
  const recebido = Buffer.from(req.params.token);
  const esperado = Buffer.from(cfg.TEO_EMAIL_ENTRADA_TOKEN ?? "");
  if (!esperado.length || recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) return reply.code(404).send();
  const chaveLeitura = cfg.TEO_RESEND_LEITURA_KEY ?? cfg.RESEND_API_KEY;
  if (!chaveLeitura) return { ok: true };
  try {
    const n = await tratarEmailRecebido(
      {
        db,
        dominio: cfg.TEO_EMAIL_ENTRADA_DOMINIO,
        resendKey: chaveLeitura,
        entregar: entregarEmail,
        avisar: async (id, texto) => {
          await central.entregar(id, { texto });
        },
      },
      req.body ?? {},
    );
    if (n) req.log.info({ entregas: n }, "e-mail encaminhado entregue");
  } catch (err) {
    // 500 faz o Resend tentar de novo mais tarde.
    req.log.warn({ err: String(err).slice(0, 200) }, "e-mail encaminhado falhou");
    return reply.code(500).send();
  }
  return { ok: true };
});

app.get("/api/teo/email-entrada", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  const a = await perfilDaSessao(req, user.id);
  reply.header("Cache-Control", "no-store");
  if (!a || !cfg.TEO_EMAIL_ENTRADA_TOKEN) return { disponivel: false, endereco: null };
  // Com o usuário do assistente (noEsquema), não com o superusuário do produto.
  const { r, caixas } = await noEsquema(a, async (d) => ({
    r: await d.query<{ n: string }>("SELECT count(*)::text AS n FROM emails_recebidos WHERE data > now() - interval '7 days'").catch(() => ({ rows: [{ n: "0" }] })),
    // As caixas que já encaminham nos últimos 30 dias (a caixa de origem de cada e-mail).
    caixas: await d
      .query<{ endereco: string; recebidos: string; ultimo: Date }>(
        `SELECT caixa AS endereco, count(*)::text AS recebidos, max(data) AS ultimo
         FROM emails_recebidos
         WHERE data > now() - interval '30 days' AND caixa <> ''
         GROUP BY 1 ORDER BY max(data) DESC LIMIT 20`,
      )
      .catch(() => ({ rows: [] as { endereco: string; recebidos: string; ultimo: Date }[] })),
  })).catch(() => ({ r: { rows: [{ n: "0" }] }, caixas: { rows: [] as { endereco: string; recebidos: string; ultimo: Date }[] } }));
  return {
    disponivel: true,
    endereco: await enderecoDeEntrada(db, a.id, cfg.TEO_EMAIL_ENTRADA_DOMINIO),
    recebidos7dias: Number(r.rows[0]?.n ?? 0),
    caixas: caixas.rows.map((c) => ({ endereco: c.endereco, recebidos: Number(c.recebidos), ultimo: c.ultimo })),
  };
});

// ─── Telas novas (/api/teo/app/*): repassa ao processo da pessoa, com o token do painel ───

/** O site pediu "Todos" os números (query, cabeçalho ou o cookie do seletor). */
function pediuTodos(req: { headers: Record<string, unknown>; query?: unknown }): boolean {
  const q = (req.query as Record<string, unknown> | undefined)?.perfil;
  const h = req.headers["x-teo-perfil"];
  if (typeof q === "string" && q) return q === "todos";
  if (typeof h === "string" && h) return h === "todos";
  return lerCookie(req, "teo.perfil") === "todos";
}

/**
 * GET de uma tela em todos os números da conta (perfis_juntar.ts). Um número parado ou lento não
 * derruba a tela: fica de fora. A ficha de uma pessoa (`pessoa/<jid>`) vem do primeiro número que a conhece.
 */
async function telasDeTodos(req: { url: string }, reply: import("fastify").FastifyReply, userId: string) {
  const perfis = (await assistentesDoUsuario(db, userId)).filter((p) => p.estado !== "novo" && supervisor.rodando(p.id));
  if (!perfis.length) return reply.code(409).send({ erro: "Conecte o seu WhatsApp antes." });
  const caminho = req.url.replace(/^\/api\/teo\/app\//, "").replace(/([?&])perfil=todos&?/, "$1").replace(/[?&]$/, "");
  const respostas = await Promise.all(
    perfis.map(async (p) => {
      const r = await fetch(`http://127.0.0.1:${p.porta}/app/${caminho}`, {
        headers: { Authorization: `Bearer ${tokenPainelDe(cofre, p.id)}` },
        signal: AbortSignal.timeout(20_000),
      }).catch(() => null);
      const corpo = r?.ok ? await r.json().catch(() => null) : null;
      return { p, ok: Boolean(r?.ok) && corpo !== null, corpo };
    }),
  );
  const boas = respostas.filter((x) => x.ok);
  reply.header("Cache-Control", "no-store");
  if (!boas.length) return reply.code(502).send({ erro: "O assistente não respondeu." });
  const marca = (p: Assistente) => ({ perfil: p.id, perfil_nome: p.perfil_nome, perfil_letra: p.perfil_letra, perfil_cor: p.perfil_cor });
  if (/^pessoa\//.test(caminho)) return { ...(boas[0].corpo as object), ...marca(boas[0].p) };
  return juntarRespostas(boas.map((x) => ({ marca: marca(x.p), corpo: x.corpo })));
}

app.route<{ Params: { "*": string } }>({
  method: ["GET", "POST"],
  url: "/api/teo/app/*",
  handler: async (req, reply) => {
    const user = await usuarioDa(req);
    if (!user) return reply.code(401).send({ erro: "Entre de novo." });
    if (req.method === "POST" && !origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
    // Seletor em "Todos" (F5): leitura junta os números da conta; ação precisa dizer de qual número é.
    if (pediuTodos(req)) {
      if (req.method === "POST") return reply.code(400).send({ erro: "Escolha de qual WhatsApp é esta ação." });
      return telasDeTodos(req, reply, user.id);
    }
    const a = await perfilDaSessao(req, user.id);
    if (!a || a.estado === "novo") return reply.code(409).send({ erro: "Conecte o seu WhatsApp antes." });
    if (!supervisor.rodando(a.id)) return reply.code(503).send({ erro: "O seu assistente não está ligado agora." });
    const caminho = req.url.replace(/^\/api\/teo\/app\//, "");
    const r = await fetch(`http://127.0.0.1:${a.porta}/app/${caminho}`, {
      method: req.method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenPainelDe(cofre, a.id)}` },
      body: req.method === "POST" ? JSON.stringify(req.body ?? {}) : undefined,
      signal: AbortSignal.timeout(120_000),
    }).catch(() => null);
    if (!r) return reply.code(502).send({ erro: "O assistente não respondeu." });
    reply.code(r.status).header("Cache-Control", "no-store").type(r.headers.get("content-type") ?? "application/json");
    return reply.send(await r.text());
  },
});

// ─── Central de avisos (Telegram do Teo, notificação do site, WhatsApp do KoreOS) ──────

/** O que a pessoa mandou pelo Telegram ou pelo WhatsApp de avisos vai para o assistente dela. */
async function encaminharAoAssistente(id: string, m: { texto: string } | { audio: Buffer; mimetype: string }) {
  const a = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [id])).rows[0];
  if (!a || !supervisor.rodando(a.id)) return;
  await fetch(`http://127.0.0.1:${a.porta}/interno/comando`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenMcpDe(cofre, a.id)}` },
    body: JSON.stringify("texto" in m ? { texto: m.texto } : { audio: m.audio.toString("base64"), mimetype: m.mimetype }),
    signal: AbortSignal.timeout(180_000),
  });
}

/** O grupo 🤖 Teo não é conversa: fica fora da leitura do assistente (o principal e, desde a F9, o secundário). */
async function grupoForaDaLeitura(a: Assistente, grupo: string) {
  await noEsquema(a, async (d) => {
    await d.query(
      `INSERT INTO contatos (jid, nome, grupo, excluido) VALUES ($1, 'Teo KoreOS', TRUE, TRUE)
       ON CONFLICT (jid) DO UPDATE SET excluido = TRUE, nome = 'Teo KoreOS', atualizado_em = now()`,
      [grupo],
    );
  });
}

/**
 * Multi WhatsApp (F9, Lucas: "é a mesma pessoa, deve reconhecer os comandos"): o número secundário
 * conectado entra no grupo 🤖 Teo do principal, como admin, e o grupo sai da leitura dele. O LID dele
 * no grupo vai para o principal (TEO_OUTROS_DONOS), que passa a aceitar dali os comandos.
 */
async function secundariosNoGrupo() {
  const r = await db.query<Assistente & { grupo_principal: string; token_principal: string }>(
    `SELECT s.*, p.grupo_teo AS grupo_principal, p.token_instancia AS token_principal
       FROM assistentes s JOIN assistentes p ON p.user_id = s.user_id AND p.principal
      WHERE NOT s.principal AND s.estado = 'conectado' AND s.numero IS NOT NULL AND s.no_grupo_em IS NULL
        AND p.grupo_teo IS NOT NULL AND p.estado = 'conectado'
      ORDER BY s.criado_em LIMIT 3`,
  );
  for (const s of r.rows) {
    try {
      await grupoForaDaLeitura(s, s.grupo_principal);
      const lid = await frota.colocarNoGrupo(cofre.decifrar(s.token_principal), s.grupo_principal, { numero: s.numero!, token: s.token_instancia });
      await db.query("UPDATE assistentes SET no_grupo_em = now(), lid = $2 WHERE id = $1", [s.id, lid]);
      app.log.info({ assistente: s.id, lid: Boolean(lid) }, "número secundário entrou no grupo do Teo");
    } catch (err) {
      app.log.warn({ assistente: s.id, err: String(err).slice(0, 200) }, "número secundário não entrou no grupo do Teo");
    }
  }
}

/** Tira o número secundário do grupo do principal (desconectado ou apagado). */
async function tirarSecundarioDoGrupo(a: Assistente) {
  if (a.principal || !a.no_grupo_em || !a.numero) return;
  const p = await assistenteDoUsuario(db, a.user_id);
  if (p?.grupo_teo) await frota.tirarDoGrupo(cofre.decifrar(p.token_instancia), p.grupo_teo, a.numero).catch(() => undefined);
  await db.query("UPDATE assistentes SET no_grupo_em = NULL, lid = NULL WHERE id = $1", [a.id]).catch(() => undefined);
}

// Frota de números do Teo e o grupo do Teo de cada pessoa ("✨ Teo KoreOS · Nome", frota.ts).
const frota = criarFrota({
  db,
  cofre,
  evolutionUrl: cfg.EVOLUTION_API_URL,
  admin: evolution,
  webhookDe: (id) => `http://${cfg.HOST_INTERNO}:${cfg.PORT}/interno/frota/${id}/${tokenMcpDe(cofre, `frota-${id}`)}`,
  excluirDaLeitura: (a, grupo) => grupoForaDaLeitura(a, grupo),
  reiniciar: async (id) => {
    const a = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [id])).rows[0];
    if (!a) return;
    // Sem acesso, não sobe: subia, mandava as boas-vindas e uns 3 min depois a vigia derrubava com
    // "sem assinatura ativa" (auditoria do onboarding, 13/12/2026).
    if (!(await cobranca.temAcesso(a.user_id).catch(() => false))) return;
    supervisor.parar(a.id);
    if (a.estado === "conectado" || a.estado === "pareando") await supervisor.iniciar(a);
  },
  proximoPasso: async (id) => {
    const a = (await db.query<{ user_id: string }>("SELECT user_id FROM assistentes WHERE id = $1", [id])).rows[0];
    if (!a) return "";
    const ligado = await db.query("SELECT 1 FROM mcp_tokens t JOIN assistentes x ON x.id = t.assistente_id WHERE x.user_id = $1 AND t.revogado_em IS NULL LIMIT 1", [a.user_id]);
    if (ligado.rowCount) return "";
    return proximoPassoDoAgente((await planoDoUsuario(db, a.user_id)).plano, origem);
  },
  log: { info: (o, m) => app.log.info(o, m), warn: (o, m) => app.log.warn(o, m) },
});

const central = criarCentralDeAvisos({
  porGrupo: (id, texto, mencionar) => frota.enviar(id, texto, mencionar),
  grupoDe: async (id) => {
    const r = await db.query<{ grupo_teo: string | null; grupo_erro: string | null; numero: string | null }>(
      "SELECT a.grupo_teo, a.grupo_erro, f.numero FROM assistentes a LEFT JOIN frota f ON f.id = a.frota_id WHERE a.id = $1",
      [id],
    );
    const x = r.rows[0];
    return { ligado: Boolean(x?.grupo_teo), numero: x?.grupo_teo ? (x.numero ?? null) : null, erro: x?.grupo_erro ?? null };
  },
  db,
  cofre,
  urlPublica: cfg.URL_PUBLICA,
  telegram: cfg.TEO_TELEGRAM_BOT_TOKEN && cfg.TEO_TELEGRAM_BOT ? { token: cfg.TEO_TELEGRAM_BOT_TOKEN, bot: cfg.TEO_TELEGRAM_BOT.replace(/^@/, "") } : undefined,
  vapid: cfg.VAPID_PUBLICA && cfg.VAPID_PRIVADA ? { publica: cfg.VAPID_PUBLICA, privada: cfg.VAPID_PRIVADA, contato: cfg.VAPID_CONTATO } : undefined,
  evolutionUrl: cfg.EVOLUTION_API_URL,
  encaminhar: encaminharAoAssistente,
  log: { info: (o, m) => app.log.info(o, m), warn: (o, m) => app.log.warn(o, m) },
});

// O assistente entrega aqui os avisos dele. Só de dentro do container, com o token dele.
app.post<{ Params: { id: string }; Body: { texto?: string; png?: string } }>("/interno/avisos/:id", { bodyLimit: 16 * 1024 * 1024 }, async (req, reply) => {
  if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip)) return reply.code(404).send();
  if (!mesmoSegredo(req.headers.authorization, `Bearer ${tokenMcpDe(cofre, req.params.id)}`)) return reply.code(401).send();
  const texto = String(req.body?.texto ?? "").slice(0, 8000);
  if (!texto) return reply.code(400).send();
  const canais = await central.entregar(req.params.id, { texto, png: req.body?.png ? Buffer.from(req.body.png, "base64") : undefined }, { doPerfil: true });
  return { canais };
});

// Multi WhatsApp (F6): o gasto de IA dos OUTROS números da conta desde a data, para a franquia somar.
app.get<{ Params: { id: string }; Querystring: { desde?: string } }>("/interno/uso-conta/:id", async (req, reply) => {
  if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip)) return reply.code(404).send();
  if (!mesmoSegredo(req.headers.authorization, `Bearer ${tokenMcpDe(cofre, req.params.id)}`)) return reply.code(401).send();
  const desde = new Date(String(req.query.desde ?? ""));
  if (Number.isNaN(desde.getTime())) return reply.code(400).send();
  return { usd: await gastoDosOutros(req.params.id, desde) };
});

/** Gasto de IA (franquia.ts) dos outros números da conta deste assistente, somado. */
async function gastoDosOutros(assistenteId: string, desde: Date): Promise<number> {
  const r = await db.query<Assistente>(
    "SELECT b.* FROM assistentes a JOIN assistentes b ON b.user_id = a.user_id AND b.id <> a.id WHERE a.id = $1 AND b.estado <> 'novo'",
    [assistenteId],
  );
  let usd = 0;
  for (const b of r.rows) usd += (await noEsquema(b, (d) => gastoDesde(d, desde)).catch(() => ({ usd: 0 }))).usd;
  return usd;
}

// Multi WhatsApp (F4): o dono escreve no grupo 🤖 Teo (ou no Telegram), o comando chega ao principal e,
// se o id tem a letra de outro perfil ("ok E12"), o principal manda aqui. Só para outro número da
// MESMA conta, achado pela letra: um processo nunca alcança outra conta por este caminho.
app.post<{ Params: { id: string }; Body: { texto?: string; letra?: string } }>("/interno/encaminhar/:id", async (req, reply) => {
  if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip)) return reply.code(404).send();
  if (!mesmoSegredo(req.headers.authorization, `Bearer ${tokenMcpDe(cofre, req.params.id)}`)) return reply.code(401).send();
  const texto = String(req.body?.texto ?? "").trim().slice(0, 4000);
  const letra = String(req.body?.letra ?? "").toUpperCase();
  if (!texto || !/^[A-Z]$/.test(letra)) return reply.code(400).send();
  const r = await db.query<{ id: string; perfil_nome: string }>(
    `SELECT b.id, b.perfil_nome FROM assistentes a JOIN assistentes b ON b.user_id = a.user_id AND b.id <> a.id
      WHERE a.id = $1 AND b.perfil_letra = $2 AND b.estado IN ('pareando', 'conectado')`,
    [req.params.id, letra],
  );
  const alvo = r.rows[0];
  if (!alvo || !supervisor.rodando(alvo.id)) return reply.code(404).send({ erro: `Não achei o WhatsApp ${letra} ligado nesta conta.` });
  req.log.info({ de: req.params.id, para: alvo.id }, "comando encaminhado a outro perfil");
  // Não espera a resposta: o perfil de destino avisa pelos canais da conta, como qualquer aviso.
  void encaminharAoAssistente(alvo.id, { texto }).catch((err) => app.log.warn({ err: String(err).slice(0, 200), para: alvo.id }, "encaminhar comando falhou"));
  return { ok: true, perfil: alvo.perfil_nome };
});

// O número que de fato conectou (index.ts, `conferirNumeroReal`): o digitado na tela pode ser outro
// (no QR, nada prova o número). Se o real é de outra conta, o WhatsApp sai; senão, ele vale.

/**
 * O número que de fato conectou: comprova (numeros_whatsapp), corrige o digitado ou desconecta (de
 * outra conta, ou já em outro perfil da conta). Vem do processo (primeira mensagem do próprio dono)
 * ou do login lido na Evolution (conferirPareamento), que é o que vale no QR sem número digitado.
 */
async function aplicarNumeroReal(a: Assistente, numero: string): Promise<{ ok: boolean }> {
  const log = app.log;
  const r = await registrarNumero(db, a.user_id, numero, a.id);
  // Comprovado: se este WhatsApp já usou a garantia nos últimos 12 meses, a garantia desta conta acaba.
  if (r.ok && (await cobranca.reconferirGarantia(a.user_id).catch(() => false))) log.warn({ assistente: a.id }, "garantia anulada: WhatsApp já usou uma");
  // O mesmo número digitado: só fica comprovado (e passa a valer para a indicação).
  if (r.ok && numero === a.numero) return { ok: true };
  if (!r.ok && r.motivo === "outro_perfil") {
    // Multi WhatsApp: o mesmo WhatsApp em dois perfis da conta. Este aviso chega a cada vez que um
    // processo sobe (e os perfis reiniciam quando a conta muda): sai sempre o conectado por último,
    // nunca o que já estava em uso, e só se o outro está conectado de fato (pareando ainda não conta).
    const outro = (
      await db.query<Assistente>(
        `SELECT * FROM assistentes WHERE user_id = $1 AND id <> $2 AND estado = 'conectado'
           AND (CASE WHEN numero LIKE '55%' AND length(numero) IN (12, 13) THEN left(numero, 4) || right(numero, 8) ELSE numero END) = $3`,
        [a.user_id, a.id, numeroCanonico(numero)],
      )
    ).rows[0];
    if (!outro) return { ok: true };
    const tempo = (x: Assistente) => new Date(x.conectado_em ?? x.atualizado_em ?? 0).getTime();
    const sai = tempo(outro) > tempo(a) ? outro : a;
    supervisor.parar(sai.id);
    if (evolution) await evolution.sair(cofre.decifrar(sai.token_instancia)).catch(() => null);
    await mudarEstado(db, sai.id, "parado");
    await avisarEquipe(`🚫 Teo: a conta ${a.user_id} ligou o WhatsApp ${numero} em dois perfis. O mais novo foi desconectado.`);
    return { ok: sai.id !== a.id };
  }
  if (!r.ok) {
    supervisor.parar(a.id);
    if (evolution) await evolution.sair(cofre.decifrar(a.token_instancia)).catch(() => null);
    await mudarEstado(db, a.id, "parado");
    await avisarEquipe(`🚫 Teo: a conta ${a.user_id} conectou o WhatsApp ${numero}, que é de outra conta (digitou ${a.numero}). Desconectado.`);
    return { ok: false };
  }
  await db.query("UPDATE assistentes SET numero = $2, atualizado_em = now() WHERE id = $1", [a.id, numero]);
  log.warn({ assistente: a.id }, "número real diferente do digitado: corrigido");
  supervisor.parar(a.id);
  await supervisor.iniciar({ ...a, numero });
  return { ok: true };
}

app.post<{ Params: { id: string }; Body: { numero?: string } }>("/interno/numero-real/:id", async (req, reply) => {
  if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip)) return reply.code(404).send();
  if (!mesmoSegredo(req.headers.authorization, `Bearer ${tokenMcpDe(cofre, req.params.id)}`)) return reply.code(401).send();
  const numero = normalizarNumero(req.body?.numero);
  const a = (await db.query<Assistente>("SELECT * FROM assistentes WHERE id = $1", [req.params.id])).rows[0];
  if (!a || !numero) return { ok: true };
  return aplicarNumeroReal(a, numero);
});

// Eventos dos números da frota (rede interna). Nada a fazer com eles por enquanto: os comandos
// da pessoa chegam pelo processo dela (o grupo é chat do dono), e a saúde é conferida por status.
app.post<{ Params: { id: string; token: string } }>("/interno/frota/:id/:token", { bodyLimit: LIMITE_WEBHOOK }, async (req, reply) => {
  if (!mesmoSegredo(req.params.token, tokenMcpDe(cofre, `frota-${req.params.id}`))) return reply.code(404).send();
  return { ok: true };
});

// Webhook da instância do WhatsApp de avisos (vem da Evolution, pela rede interna).
app.post<{ Params: { token: string } }>("/interno/avisos-whatsapp/:token", { bodyLimit: LIMITE_WEBHOOK }, async (req, reply) => {
  if (!mesmoSegredo(req.params.token, tokenMcpDe(cofre, "avisos-whatsapp"))) return reply.code(404).send();
  await central.webhookWhatsapp(req.body).catch((err) => req.log.warn({ err: String(err).slice(0, 200) }, "webhook de avisos falhou"));
  return { ok: true };
});

app.get("/api/teo/avisos", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  const a = await assistenteDoUsuario(db, user.id);
  reply.header("Cache-Control", "no-store");
  if (!a) return { telegram: { disponivel: false, ligado: false }, push: { disponivel: false, aparelhos: 0 }, whatsapp: { disponivel: false, ligado: false } };
  return central.situacao(a.id);
});

app.post<{ Body: { canal?: string; inscricao?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; aparelho?: string } }>(
  "/api/teo/avisos/ligar",
  async (req, reply) => {
    const user = await usuarioDa(req);
    if (!user) return reply.code(401).send({ erro: "Entre de novo." });
    if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
    const a = await assistenteDoUsuario(db, user.id);
    if (!a || a.estado === "novo") return reply.code(409).send({ erro: "Conecte o seu WhatsApp antes." });
    const s = await central.situacao(a.id);
    const canal = req.body?.canal;
    if (canal === "telegram" && s.telegram.disponivel) {
      const codigo = await central.gerarCodigo(a.id, "telegram");
      return { link: `https://t.me/${s.telegram.bot}?start=${codigo}` };
    }
    if (canal === "whatsapp" && s.whatsapp.disponivel) {
      const codigo = await central.gerarCodigo(a.id, "whatsapp");
      const texto = `ativar ${codigo}`;
      return { link: `https://wa.me/${s.whatsapp.numero}?text=${encodeURIComponent(texto)}`, texto, numero: s.whatsapp.numero };
    }
    if (canal === "push" && s.push.disponivel) {
      const i = req.body?.inscricao;
      if (!i?.endpoint || !i.endpoint.startsWith("https://") || !i.keys?.p256dh || !i.keys?.auth) return reply.code(400).send({ erro: "Inscrição inválida." });
      await central.inscreverPush(a.id, { endpoint: i.endpoint, keys: { p256dh: i.keys.p256dh, auth: i.keys.auth } }, String(req.body?.aparelho ?? ""));
      return { ok: true };
    }
    return reply.code(400).send({ erro: "Esse canal não está disponível." });
  },
);

app.post<{ Body: { canal?: string } }>("/api/teo/avisos/desligar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const a = await assistenteDoUsuario(db, user.id);
  const canal = req.body?.canal;
  if (a && (canal === "telegram" || canal === "push" || canal === "whatsapp")) await central.desligar(a.id, canal);
  return { ok: true };
});

app.post("/api/teo/avisos/testar", async (req, reply) => {
  const user = await usuarioDa(req);
  if (!user) return reply.code(401).send({ erro: "Entre de novo." });
  if (!origemConfere(req)) return reply.code(403).send({ erro: "Origem não permitida." });
  const a = await assistenteDoUsuario(db, user.id);
  if (!a) return reply.code(409).send({ erro: "Conecte o seu WhatsApp antes." });
  const canais = await central.entregar(a.id, { texto: "🔔 *Teste do Teo*\nSe você está vendo isto, os avisos chegam por aqui." });
  return { canais };
});

await app.listen({ port: cfg.PORT, host: "0.0.0.0" });
const pararTelegramDoTeo = central.ouvirTelegram();
process.on("SIGTERM", () => pararTelegramDoTeo());
// Só quem tem acesso: sem isto, a cada deploy quem não paga rodava (e lia com IA) até o vigia parar.
// Multi WhatsApp: e só os perfis que cabem no plano (o principal primeiro).
const podemRodar = new Map<string, Promise<Set<string>>>();
const n = await supervisor.iniciarTodos(async (a) => {
  if (!podemRodar.has(a.user_id)) podemRodar.set(a.user_id, perfisQuePodemRodar(a.user_id).catch(() => new Set<string>()));
  return (await podemRodar.get(a.user_id)!).has(a.id);
});
app.log.info({ assistentes: n }, "assistentes iniciados");

// Vigia do WhatsApp: a cada 3 min confere a sessão de cada número conectado na Evolution
// e pede a reconexão do que caiu (uma troca de versão da Evolution derrubou a sessão em
// 28/11 e ela ficou em "Reconnecting" até alguém notar). Também garante o processo de pé.
// Rodadas seguidas em que a sessão estava ligada ao WhatsApp mas sem login (o aparelho saiu).
const semLogin = new Map<string, number>();
// Rodadas seguidas em que a sessão nem ligou. A Evolution só dá login com a sessão ligada, então caído
// e sem login juntos não dizem se o aparelho saiu. Mas o do Toshio ficou assim de 11/12 13:56 em
// diante, com 100 pedidos de reconexão, sem aviso a ninguém e com a tela recusando parear de novo
// ("já está conectado"). Passados ~30 min, é tratado como desconectado.
const caido = new Map<string, number>();
const RODADAS_ATE_DESISTIR = 10;

/** Volta o número para "novo" (a tela deixa parear de novo), para o processo e avisa o dono. */
/**
 * Instância sem login que fica para trás na Evolution: ela religa sozinha e gera QR sem parar (a do
 * Luan passou o 14/12/2026 inteiro em laço, cinco QR por segundo). Quem volta a "novo" perde a
 * instância; o próximo /conectar cria outra.
 */
async function apagarInstanciaSemLogin(a: Assistente) {
  if (!evolution) return;
  const s = await evolution.status(cofre.decifrar(a.token_instancia)).catch(() => null);
  if (s?.logado) return;
  await evolution.apagarInstancia(a.instancia).catch((err) => app.log.warn({ assistente: a.id, err: String(err).slice(0, 200) }, "instância sem login não saiu"));
}

async function pedirPareamentoDeNovo(a: Assistente, motivo: string) {
  app.log.warn({ assistente: a.id, motivo }, "WhatsApp sem login; volta a pedir o pareamento");
  await mudarEstado(db, a.id, "novo");
  supervisor.parar(a.id);
  await apagarInstanciaSemLogin(a);
  const conexoes = `${cfg.URL_PUBLICA.replace(/\/+$/, "")}/conexoes`;
  await central
    .entregar(a.id, { texto: `⚠️ O seu WhatsApp se desconectou do Teo. Para eu voltar a acompanhar as conversas, conecte de novo aqui: ${conexoes}` })
    .catch(() => []);
}

async function vigiarConexoes() {
  if (!evolution) return;
  // Pareando: a tela confere o código enquanto está aberta. Quem digitou e fechou a página ficava
  // "pareando" para sempre, sem grupo 🤖 Teo nem boas-vindas (o João Júnior, 13/12/2026).
  const pareando = await db.query<Assistente>("SELECT * FROM assistentes WHERE estado = 'pareando'");
  for (const a of pareando.rows) {
    const depois = await conferirPareamento(a, a.user_id).catch((err) => {
      app.log.warn({ assistente: a.id, err: String(err).slice(0, 200) }, "conferir pareamento falhou");
      return null;
    });
    // Código abandonado há um dia: volta a "novo" (a tela oferece parear de novo do zero), para o
    // processo e libera a vaga, que "pareando" ocupava para sempre.
    if (depois?.estado === "pareando" && a.atualizado_em && Date.now() - new Date(a.atualizado_em).getTime() > 24 * 3600_000) {
      supervisor.parar(a.id);
      await mudarEstado(db, a.id, "novo");
      await apagarInstanciaSemLogin(a);
      app.log.info({ assistente: a.id }, "pareamento abandonado há 24 h: voltou a novo");
    }
  }
  const r = await db.query<Assistente>("SELECT * FROM assistentes WHERE estado = 'conectado'");
  // Quantos estão caídos há tempo nesta rodada: mais de um ao mesmo tempo é o WhatsApp ou a Evolution
  // fora, não o aparelho de alguém, e aí ninguém é mandado parear de novo.
  const antigos = r.rows.filter((a) => (caido.get(a.id) ?? 0) + 1 >= RODADAS_ATE_DESISTIR).length;
  for (const a of r.rows) {
    try {
      const token = cofre.decifrar(a.token_instancia);
      const s = await evolution.status(token);
      if (!s.conectado) {
        const n = (caido.get(a.id) ?? 0) + 1;
        caido.set(a.id, n);
        if (n >= RODADAS_ATE_DESISTIR && antigos === 1 && !s.logado) {
          caido.delete(a.id);
          await pedirPareamentoDeNovo(a, `caído há ${n} rodadas`);
          continue;
        }
        app.log.warn({ assistente: a.id, logado: s.logado, rodadas: n }, "WhatsApp caído; pedindo reconexão");
        await evolution.conectar(token, webhookDe(a, cfg.HOST_INTERNO, cofre.decifrar(a.webhook_token)));
        continue;
      }
      caido.delete(a.id);
      if (!s.logado) {
        // Ligado sem login: o aparelho foi desconectado (pelo celular, ou pela Evolution, como o do
        // Pedro em 09/12/2026). Antes ficava "conectado" para sempre e a tela recusava parear de novo.
        // Duas rodadas seguidas (~3 min), para não pegar o instante em que a sessão está religando.
        const n = (semLogin.get(a.id) ?? 0) + 1;
        semLogin.set(a.id, n);
        if (n >= 2) {
          semLogin.delete(a.id);
          await pedirPareamentoDeNovo(a, "ligado sem login");
        }
      } else semLogin.delete(a.id);
    } catch (err) {
      app.log.warn({ assistente: a.id, err: String(err).slice(0, 200) }, "vigia do WhatsApp falhou");
    }
  }
  // Uma vez por conta (multi WhatsApp): teste acabou ou pagamento em atraso além da tolerância, para
  // tudo (a memória fica) com um aviso só; perfil que não cabe no plano para; o conectado que pode e
  // caiu volta.
  for (const usuario of new Set(r.rows.map((a) => a.user_id))) {
    await sincronizarPerfis(usuario, { subir: "conectado" }).catch((err) => app.log.warn({ usuario, err: String(err).slice(0, 200) }, "vigia dos perfis falhou"));
  }
}
setInterval(() => void vigiarConexoes(), 3 * 60_000).unref();
// Multi WhatsApp: número novo, apagado ou trocado na conta reinicia os outros perfis (F3).
setInterval(() => void supervisor.conferirContas().catch((err) => app.log.warn({ err: String(err) }, "conferir contas falhou")), 60_000).unref();

// Frota: a cada minuto confere os números, monta o grupo do Teo de quem ainda não tem e conclui
// o que ficou pela metade (criação falhou: 30 min para tentar de novo; etapa depois: 5 min).
let frotaOcupada = false;
async function cuidarDaFrota() {
  if (frotaOcupada || !evolution) return;
  frotaOcupada = true;
  try {
    await frota.verificar();
    const r = await db.query<Assistente>(
      // Só o principal tem grupo 🤖 Teo (Multi WhatsApp F4): os outros números da conta usam o dele.
      `SELECT * FROM assistentes WHERE estado = 'conectado' AND principal AND (grupo_teo IS NULL OR grupo_pronto_em IS NULL)
         AND (grupo_tentado_em IS NULL
              OR grupo_tentado_em < now() - CASE WHEN grupo_teo IS NULL THEN interval '30 minutes' ELSE interval '5 minutes' END)
       ORDER BY grupo_teo IS NULL, criado_em LIMIT 2`,
    );
    for (const a of r.rows) {
      // Sem assinatura, nada de grupo: o processo não roda e as boas-vindas viravam "sem assinatura".
      if (!(await cobranca.temAcesso(a.user_id).catch(() => false))) continue;
      // Grupo novo precisa de vaga na frota; concluir um que já existe, não. Sem vaga, a pessoa ficava
      // sem grupo e ninguém sabia: marca o erro (aparece no admin) e avisa a equipe uma vez.
      if (!a.grupo_teo && !(await frota.escolher())) {
        if (a.grupo_erro !== "sem vaga na frota") {
          await db.query("UPDATE assistentes SET grupo_erro = 'sem vaga na frota' WHERE id = $1", [a.id]);
          await avisarEquipe(`⚠️ Teo: sem vaga na frota para o grupo de um cliente novo (${a.id}). Ligue ou aqueça outro número.`);
        }
        continue;
      }
      try {
        await frota.montarGrupo(a);
      } catch (err) {
        const erro = String((err as Error).message ?? err).slice(0, 300);
        await db.query("UPDATE assistentes SET grupo_erro = $2, grupo_tentado_em = now() WHERE id = $1", [a.id, erro]);
        app.log.warn({ assistente: a.id, err: erro }, "frota: montar o grupo falhou");
      }
    }
    await secundariosNoGrupo();
  } catch (err) {
    app.log.warn({ err: String(err).slice(0, 200) }, "frota: rodada falhou");
  } finally {
    frotaOcupada = false;
  }
}
setInterval(() => void cuidarDaFrota(), 60_000).unref();

// Onboarding: lembrete de ligar o agente (2 h, 24 h, 72 h) e e-mail a quem criou a conta e não
// conectou o WhatsApp (1 h, 24 h). Ver onboarding.ts.
const escaparHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const enviarEmailDoProduto = cfg.RESEND_API_KEY ? emailPeloResend(cfg.RESEND_API_KEY, cfg.EMAIL_REMETENTE) : null;
setInterval(
  () =>
    void lembretesDoOnboarding({
      db,
      origem,
      plano: async (id) => (await planoDoUsuario(db, id)).plano,
      temAcesso: (id) => cobranca.temAcesso(id),
      avisar: async (id, texto) => (await central.entregar(id, { texto })).length > 0,
      enviarEmail: async (e) => {
        if (!enviarEmailDoProduto) throw new Error("sem RESEND_API_KEY");
        await enviarEmailDoProduto({ ...e, html: `<p>${escaparHtml(e.texto).replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br>")}</p>` });
      },
      log: { warn: (o, m) => app.log.warn(o, m), info: (o, m) => app.log.info(o, m) },
    }).catch((err) => app.log.warn({ err: String(err).slice(0, 200) }, "onboarding: lembretes falharam")),
  5 * 60_000,
).unref();

for (const sinal of ["SIGTERM", "SIGINT"] as const) {
  process.on(sinal, async () => {
    supervisor.pararTodos();
    pararRegistro();
    await registro.fechar().catch(() => undefined);
    await app.close();
    await db.end();
    process.exit(0);
  });
}
