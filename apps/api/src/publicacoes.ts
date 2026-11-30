/**
 * Publicações do DJEN pela OAB do dono (perfil advogado; Lucas, 29/11/2026, da rotina do Douglas).
 * O Recorte da OAB por e-mail só traz o tribunal do estado da seccional; o DJEN traz todos (TJ de
 * outro estado, TRF, TRT). O Teo consulta algumas vezes por dia útil e avisa no grupo só o que é
 * novo. Não calcula prazo: diz o que saiu e manda conferir no PJe. Sem IA: a mensagem é montada.
 */
import { partesDoAto, trechoDoAto, type PartesDoAto } from "./partes_djen.js";
import { gravarEstado, lerEstado, type Db } from "./db.js";
import {
  cancelada,
  classificarAto,
  ErroDjen,
  formatarCnj,
  oabEmTexto,
  processoDe,
  saidaSegura,
  soDigitos,
  textoLimpo,
  ufDoTribunal,
  type Djen,
  type ItemDjen,
  type Oab,
} from "./djen.js";
import { dataCurta, diasUteisEntre, ehDiaUtil, relogio } from "./formato.js";

/** Horários da varredura, no fuso do dono (Brasília), nos dias úteis. */
export const HORARIOS_DJEN = ["08:00", "13:00", "18:00"] as const;
/** Janela da varredura: o DJEN às vezes publica com atraso, então olha os últimos dias corridos. */
const JANELA_DIAS = 5;
/** Na primeira varredura de uma OAB, o resumo cobre uma semana. */
const JANELA_INICIO_DIAS = 7;
/** O grupo corta em 4000 (frota.ts); folga para o emoji e a marcação. */
const TAMANHO_MAX = 3500;
export const RODAPE = "_Confira no PJe; o controle oficial de prazos é seu._";

/** "8h, 13h e 18h". */
function horariosEmTexto(): string {
  const h = HORARIOS_DJEN.map((x) => `${Number(x.slice(0, 2))}h`);
  return `${h.slice(0, -1).join(", ")} e ${h.at(-1)}`;
}

const NOME_UF: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo",
  GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba",
  PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul",
  RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
};

// ─── Onde fica o que já foi visto ───────────────────────────────────────────────────────

export interface VistaDjen {
  avisada: boolean;
  cancelada_avisada: boolean;
}

/** Atrás de interface: os testes usam um em memória; o processo, a tabela `djen_vistas`. */
export interface ArmazemDjen {
  lerEstado(chave: string): Promise<string | null>;
  gravarEstado(chave: string, valor: string): Promise<void>;
  /** Pelo hash ou pelo id (a API pode mudar um deles no cancelamento). */
  vista(hash: string, id: number): Promise<VistaDjen | null>;
  /** Grava como vista; `avisada` e `canceladaAvisada` só sobem, nunca voltam a falso. */
  marcar(item: ItemDjen, oab: string, flags: { avisada: boolean; canceladaAvisada?: boolean }): Promise<void>;
  /** Esquece o que é antigo: a janela é de dias. */
  limpar(): Promise<void>;
}

export function armazemPg(db: Db): ArmazemDjen {
  return {
    lerEstado: (chave) => lerEstado(db, chave),
    gravarEstado: (chave, valor) => gravarEstado(db, chave, valor),
    async vista(hash, id) {
      const r = await db.query<VistaDjen>("SELECT avisada, cancelada_avisada FROM djen_vistas WHERE hash = $1 OR item_id = $2 LIMIT 1", [hash, id]);
      return r.rows[0] ?? null;
    },
    async marcar(item, oab, f) {
      await db.query(
        `INSERT INTO djen_vistas (hash, item_id, oab, processo, tribunal, disponibilizada, avisada, cancelada_avisada)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (hash) DO UPDATE SET avisada = djen_vistas.avisada OR EXCLUDED.avisada,
                                          cancelada_avisada = djen_vistas.cancelada_avisada OR EXCLUDED.cancelada_avisada`,
        [item.hash, item.id, oab, processoDe(item), item.siglaTribunal ?? null, item.data_disponibilizacao ?? null, f.avisada, Boolean(f.canceladaAvisada)],
      );
      // O cancelamento pode vir com outro hash e o mesmo id: marca a linha antiga também.
      if (f.canceladaAvisada) await db.query("UPDATE djen_vistas SET cancelada_avisada = TRUE WHERE item_id = $1", [item.id]);
    },
    async limpar() {
      await db.query("DELETE FROM djen_vistas WHERE vista_em < now() - interval '60 days'");
    },
  };
}

// ─── Datas ──────────────────────────────────────────────────────────────────────────────

/** "2026-11-29" menos n dias. */
function diaMenos(dia: string, n: number): string {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d - n)).toISOString().slice(0, 10);
}

/** "2026-11-27..." → "27/11". */
function diaCurto(data: string | undefined): string {
  const m = String(data ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}` : String(data ?? "");
}

/** O dia de início para cobrir os últimos n dias úteis (hoje conta, se for útil). */
export function inicioDosDiasUteis(agora: Date, fuso: string, n: number): string {
  const hoje = relogio(agora, fuso).dia;
  let contados = 0;
  for (let i = 0; ; i++) {
    const dia = diaMenos(hoje, i);
    // Meio-dia UTC daquele dia cai no mesmo dia no Brasil: serve para saber o dia da semana.
    if (ehDiaUtil(new Date(`${dia}T15:00:00Z`), fuso)) contados++;
    if (contados >= n) return dia;
  }
}

// ─── A mensagem ─────────────────────────────────────────────────────────────────────────

/** Item com a OAB pela qual chegou. */
export interface Achado {
  item: ItemDjen;
  oab: Oab;
}

function chaveDoProcesso(item: ItemDjen): string {
  return soDigitos(String(item.numero_processo ?? item.numeroprocessocommascara ?? "")) ?? processoDe(item);
}

/** Fora do estado das OABs do dono: é o que o Recorte da seccional não traz. TRF e tribunal superior contam como fora. */
export function foraDasOabs(item: ItemDjen, ufs: string[]): boolean {
  const uf = ufDoTribunal(item.siglaTribunal);
  return !uf || !ufs.includes(uf);
}

function linkSeguro(link: unknown): string | null {
  const l = String(link ?? "").trim();
  return /^https:\/\/[^\s<>"]{5,400}$/i.test(l) ? l : null;
}

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}


const MINUSCULAS = new Set(["de", "da", "do", "das", "dos", "e", "em", "na", "no", "para", "pelo", "pela", "a", "o"]);
const SIGLAS = new Set(["LTDA", "ME", "EPP", "EIRELI", "SPE", "S/A", "SA", "S.A.", "CIA", "INSS", "CEF", "MEI", "II", "III", "IV"]);

/** "BANCO DO NORDESTE DO BRASIL S/A" → "Banco do Nordeste do Brasil S/A" (o DJEN manda tudo em maiúsculas). */
export function nomeLegivel(nome: string): string {
  return nome
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => {
      const up = w.toUpperCase();
      if (SIGLAS.has(up) || /^([a-z]\.)+$/i.test(w) || !/[aeiouáéíóúâêôãõà]/i.test(w)) return up;
      if (i > 0 && MINUSCULAS.has(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}

/** Nome da parte sem o "1. " da frente e sem o "(AGRAVANTE)" do fim, que alguns tribunais põem. */
function nomeDaParte(bruto: unknown): string {
  const n = String(bruto ?? "")
    .replace(/^\s*\d+\s*[.)-]\s*/, "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
  return saidaSegura(nomeLegivel(n), 60);
}

function listaDeNomes(nomes: string[], max = 3): string {
  const unicos = [...new Set(nomes.filter(Boolean))];
  return unicos.length > max ? `${unicos.slice(0, max).join(", ")} e mais ${unicos.length - max}` : unicos.join(", ");
}

const NOME_POLO: Record<"A" | "P", string> = { A: "polo ativo", P: "polo passivo" };

/**
 * Quem é o cliente e contra quem, para o dono (e quem não é advogado) saber de que caso se trata.
 * Usa o primeiro ato do processo em que o cabeçalho diz o lado dele; senão, quem foi intimado.
 */
export function linhasDePartes(itens: ItemDjen[], numeros: string[]): string[] {
  let melhor: PartesDoAto | null = null;
  for (const it of itens) {
    for (const n of numeros.length ? numeros : [""]) {
      const p = partesDoAto(it, n, textoLimpo(it.texto));
      if (p.fonte === "texto") {
        melhor = p;
        break;
      }
      if (!melhor && p.fonte) melhor = p;
    }
    if (melhor?.fonte === "texto") break;
  }
  if (!melhor || !melhor.cliente.length) return [];
  const nomes = (l: string[]) => listaDeNomes(l.map(nomeDaParte));
  const polo = melhor.poloCliente ? ` (${NOME_POLO[melhor.poloCliente]})` : "";
  const linhas = [`${melhor.fonte === "texto" ? "👤 Cliente" : "👤 Intimado"}: ${nomes(melhor.cliente)}${polo}`];
  if (melhor.contra.length) linhas.push(`⚔️ Contra: ${nomes(melhor.contra)}`);
  return linhas;
}

function classeDe(item: ItemDjen): string {
  return saidaSegura(nomeLegivel(String(item.nomeClasse ?? "")), 70);
}

/** Um bloco por processo: número, tribunal (com 📍 se for fora), órgão e cada publicação. */
function blocoDoProcesso(itens: ItemDjen[], ufs: string[], numeros: string[] = []): string {
  const primeiro = itens[0];
  const fora = foraDasOabs(primeiro, ufs) ? ` · 📍 fora de ${ufs.join("/")}` : "";
  const linhas = [`📁 *${saidaSegura(processoDe(primeiro), 40)}*${fora}`];
  const orgao = saidaSegura(primeiro.nomeOrgao, 90);
  linhas.push(`🏛️ ${saidaSegura(primeiro.siglaTribunal, 12) || "Tribunal"}${orgao ? ` · ${orgao}` : ""}`);
  const classe = classeDe(primeiro);
  if (classe) linhas.push(`📂 ${classe}`);
  linhas.push(...linhasDePartes(itens, numeros));
  const jaListados = new Set<string>();
  for (const it of itens) {
    // O mesmo ato duas vezes (uma intimação por advogado do processo): mostra uma vez.
    const chave = `${it.data_disponibilizacao}|${it.tipoComunicacao}|${textoLimpo(it.texto).slice(0, 300)}`;
    if (jaListados.has(chave)) continue;
    jaListados.add(chave);
    const tipo = saidaSegura(it.tipoComunicacao, 30);
    linhas.push(`• *${classificarAto(it)}*${tipo ? ` · ${tipo}` : ""} · ${diaCurto(it.data_disponibilizacao)}`);
    const trecho = saidaSegura(trechoDoAto(textoLimpo(it.texto)), 200);
    if (trecho) linhas.push(`  _"${trecho}"_`);
    const link = linkSeguro(it.link);
    if (link) linhas.push(`  🔗 ${link}`);
  }
  return linhas.join("\n");
}

/** Agrupa por processo, com o mais recente primeiro. */
export function agruparPorProcesso(itens: ItemDjen[]): ItemDjen[][] {
  const grupos = new Map<string, ItemDjen[]>();
  for (const it of [...itens].sort((a, b) => String(b.data_disponibilizacao).localeCompare(String(a.data_disponibilizacao)))) {
    const k = chaveDoProcesso(it);
    grupos.set(k, [...(grupos.get(k) ?? []), it]);
  }
  return [...grupos.values()];
}

/** Junta os blocos em mensagens que cabem no grupo: título na primeira, rodapé na última. */
export function emPartes(titulo: string, blocos: string[], rodape = RODAPE, max = TAMANHO_MAX): string[] {
  const partes: string[][] = [[titulo]];
  let tamanho = titulo.length;
  for (const b of blocos) {
    const pedaco = b.length > max - 200 ? `${b.slice(0, max - 201)}…` : b;
    if (tamanho + pedaco.length + 2 > max - rodape.length - 2 && partes.at(-1)!.length > 1) {
      partes.push([]);
      tamanho = 0;
    }
    partes.at(-1)!.push(pedaco);
    tamanho += pedaco.length + 2;
  }
  partes.at(-1)!.push(rodape);
  const total = partes.length;
  return partes.map((p, i) => (i === 0 ? p : [`⚖️ _DJEN, continuação ${i + 1}/${total}_`, ...p]).join("\n\n"));
}

/** As mensagens do aviso de publicações novas (e das canceladas que já tinham sido avisadas). */
export function mensagensDoAviso(novos: ItemDjen[], canceladas: ItemDjen[], ufs: string[], numeros: string[] = []): string[] {
  if (!novos.length && !canceladas.length) return [];
  const partesTitulo = [
    novos.length ? plural(novos.length, "publicação nova", "publicações novas") : "",
    canceladas.length ? plural(canceladas.length, "cancelada", "canceladas") : "",
  ].filter(Boolean);
  const titulo = `⚖️ *DJEN · ${partesTitulo.join(" · ")}*`;
  const blocos = agruparPorProcesso(novos).map((g) => blocoDoProcesso(g, ufs, numeros));
  if (canceladas.length) {
    blocos.push(
      [
        "🚫 *Cancelada pelo tribunal* (já tinha avisado)",
        ...canceladas.map((c) => {
          const motivo = saidaSegura(c.motivo_cancelamento, 120);
          return `• ${saidaSegura(processoDe(c), 40)} · ${saidaSegura(c.siglaTribunal, 12)} · ${classificarAto(c)} de ${diaCurto(c.data_disponibilizacao)}${motivo ? ` — ${motivo}` : ""}`;
        }),
      ].join("\n"),
    );
  }
  return emPartes(titulo, blocos);
}

/** A primeira varredura de uma OAB: uma mensagem só, com a contagem e os de fora do estado. */
export function mensagemDeInicio(oab: Oab, itens: ItemDjen[], ufs: string[]): string {
  const fora = itens.filter((i) => foraDasOabs(i, ufs));
  const estado = NOME_UF[oab.uf] ?? oab.uf;
  const linhas = [`⚖️ *Comecei a acompanhar o DJEN pela OAB/${oab.uf} ${oab.numero}*`, ""];
  if (!itens.length) linhas.push(`Nenhuma publicação nos últimos ${JANELA_INICIO_DIAS} dias.`);
  else {
    linhas.push(
      `${plural(itens.length, "publicação", "publicações")} nos últimos ${JANELA_INICIO_DIAS} dias, ${fora.length} fora de ${estado}${fora.length ? ` (${plural(agruparPorProcesso(fora).length, "processo", "processos")}):` : "."}`,
    );
    // Um item por processo (a intimação e a lista de distribuição do mesmo processo viram uma linha).
    const grupos = agruparPorProcesso(fora);
    for (const g of grupos.slice(0, 10)) {
      const i = g[0];
      const atos = [...new Set(g.map((x) => classificarAto(x)))].join(", ");
      linhas.push("", `📁 *${saidaSegura(processoDe(i), 40)}* · ${saidaSegura(i.siglaTribunal, 12)} · ${diaCurto(i.data_disponibilizacao)}`);
      const classe = classeDe(i);
      linhas.push(`   ${classe ? `${classe} · ` : ""}${atos}`);
      for (const l of linhasDePartes(g, [oab.numero])) linhas.push(`   ${l}`);
    }
    if (grupos.length > 10) linhas.push("", `• e mais ${grupos.length - 10} processos`);
  }
  linhas.push(
    "",
    `Daqui em diante aviso aqui só o que for novo, às ${horariosEmTexto()} dos dias úteis. Para ver os últimos dias: \`publicações\`.`,
    "",
    RODAPE,
  );
  return linhas.join("\n");
}

// ─── A varredura ────────────────────────────────────────────────────────────────────────

export interface DepsPublicacoes {
  djen: Djen;
  armazem: ArmazemDjen;
  oabs: Oab[];
  fuso: string;
  avisar(texto: string): Promise<void>;
  log(o: object, t: string): void;
}

const ufsDe = (oabs: Oab[]) => [...new Set(oabs.map((o) => o.uf))];

async function consultarOab(deps: DepsPublicacoes, oab: Oab, inicio: string, fim: string): Promise<ItemDjen[]> {
  const r = await deps.djen.consultar({ numeroOab: oab.numero, ufOab: oab.uf, dataInicio: inicio, dataFim: fim });
  if (r.truncado) deps.log({ oab: oabEmTexto(oab), total: r.total }, "DJEN: consulta truncada");
  return r.itens.filter((i) => i && typeof i.hash === "string" && i.hash);
}

/**
 * Uma rodada: em dia útil, para cada OAB, os últimos dias; avisa o que é novo e o cancelamento do
 * que já tinha sido avisado. A OAB recém-cadastrada só ganha o resumo de início (não despeja tudo).
 * Devolve quantas publicações foram avisadas.
 */
export async function varrerDjen(deps: DepsPublicacoes, agora = new Date()): Promise<number> {
  if (!deps.oabs.length || !ehDiaUtil(agora, deps.fuso)) return 0;
  const hoje = relogio(agora, deps.fuso).dia;
  const ufs = ufsDe(deps.oabs);
  const inicios: string[] = [];
  const novos: Achado[] = [];
  const canceladas: Achado[] = [];
  const nestaRodada = new Set<string>();
  try {
    await deps.armazem.limpar().catch(() => undefined);
    for (const oab of deps.oabs) {
      const chaveInicio = `djen:inicio:${oabEmTexto(oab)}`;
      if (!(await deps.armazem.lerEstado(chaveInicio))) {
        const itens = await consultarOab(deps, oab, diaMenos(hoje, JANELA_INICIO_DIAS), hoje);
        // O dono soube delas pela contagem: contam como avisadas (o cancelamento depois é avisado).
        for (const i of itens) await deps.armazem.marcar(i, oabEmTexto(oab), { avisada: true, canceladaAvisada: cancelada(i) });
        inicios.push(mensagemDeInicio(oab, itens.filter((i) => !cancelada(i)), ufs));
        await deps.armazem.gravarEstado(chaveInicio, agora.toISOString());
        for (const i of itens) nestaRodada.add(i.hash);
        continue;
      }
      for (const item of await consultarOab(deps, oab, diaMenos(hoje, JANELA_DIAS), hoje)) {
        if (nestaRodada.has(item.hash)) continue;
        nestaRodada.add(item.hash);
        const v = await deps.armazem.vista(item.hash, item.id);
        if (cancelada(item)) {
          // Cancelada que o dono nunca viu: some calada. A que ele viu: avisa uma vez.
          if (v?.avisada && !v.cancelada_avisada) canceladas.push({ item, oab });
          else if (!v) await deps.armazem.marcar(item, oabEmTexto(oab), { avisada: false, canceladaAvisada: true });
          continue;
        }
        if (!v) novos.push({ item, oab });
      }
    }
  } catch (err) {
    await falhou(deps, agora, err);
    return 0;
  }
  await voltou(deps);

  for (const t of inicios) await deps.avisar(t);
  for (const t of mensagensDoAviso(
    novos.map((a) => a.item),
    canceladas.map((a) => a.item),
    ufs,
    deps.oabs.map((o) => o.numero),
  ))
    await deps.avisar(t);
  // Só depois de avisar: se o envio falhar, a próxima rodada tenta de novo.
  for (const a of novos) await deps.armazem.marcar(a.item, oabEmTexto(a.oab), { avisada: true });
  for (const a of canceladas) await deps.armazem.marcar(a.item, oabEmTexto(a.oab), { avisada: true, canceladaAvisada: true });
  return novos.length + canceladas.length;
}

/** DJEN fora: só log; o dono é avisado se passar um dia útil inteiro sem conseguir (uma vez por queda). */
async function falhou(deps: DepsPublicacoes, agora: Date, err: unknown): Promise<void> {
  deps.log({ err: String(err), status: err instanceof ErroDjen ? err.status : undefined }, "DJEN: consulta falhou; tento na próxima");
  try {
    let desde = await deps.armazem.lerEstado("djen:falha_desde");
    if (!desde) {
      desde = agora.toISOString();
      await deps.armazem.gravarEstado("djen:falha_desde", desde);
    }
    if (diasUteisEntre(new Date(desde), agora, deps.fuso) >= 1 && (await deps.armazem.lerEstado("djen:falha_avisada")) !== desde) {
      await deps.armazem.gravarEstado("djen:falha_avisada", desde);
      await deps.avisar(
        `⚠️ *DJEN*: não consigo consultar as publicações desde ${dataCurta(new Date(desde), deps.fuso)}. Sigo tentando nas próximas varreduras; enquanto isso, confira no PJe ou em comunica.pje.jus.br.`,
      );
    }
  } catch (e) {
    deps.log({ err: String(e) }, "DJEN: não deu para registrar a falha");
  }
}

async function voltou(deps: DepsPublicacoes): Promise<void> {
  const desde = await deps.armazem.lerEstado("djen:falha_desde").catch(() => null);
  if (!desde) return;
  const avisada = (await deps.armazem.lerEstado("djen:falha_avisada")) === desde;
  await deps.armazem.gravarEstado("djen:falha_desde", "");
  if (avisada) await deps.avisar("✅ *DJEN* voltou a responder: sigo avisando as publicações novas por aqui.");
}

// ─── O comando "publicações" ────────────────────────────────────────────────────────────

/** "publicações", "djen", "publicações 0001234-56.2026.8.17.0001". */
export function lerComandoPublicacoes(texto: string): { processo?: string } | null {
  const m = texto.trim().match(/^(?:publica[çc](?:[ãa]o|[õo]es)|djen|intima[çc](?:[ãa]o|[õo]es))(?:\s+(?:do\s+)?(?:processo\s+)?([\d.\-\s]{7,30}))?[.!?]?$/i);
  if (!m) return null;
  const processo = m[1]?.replace(/\D/g, "");
  return processo ? { processo } : {};
}

/** Últimos 5 dias úteis, sob demanda; com número, só aquele processo. Marca o que mostrou como avisado. */
export async function consultarPublicacoes(deps: DepsPublicacoes, processo?: string, agora = new Date()): Promise<string[]> {
  const inicio = inicioDosDiasUteis(agora, deps.fuso, 5);
  const hoje = relogio(agora, deps.fuso).dia;
  const ufs = ufsDe(deps.oabs);
  const achados: Achado[] = [];
  const vistos = new Set<string>();
  try {
    for (const oab of deps.oabs)
      for (const item of await consultarOab(deps, oab, inicio, hoje)) {
        if (vistos.has(item.hash) || cancelada(item)) continue;
        vistos.add(item.hash);
        achados.push({ item, oab });
      }
  } catch (err) {
    deps.log({ err: String(err) }, "DJEN: consulta sob demanda falhou");
    return ["⚠️ O DJEN não respondeu agora. Tente de novo daqui a pouco; enquanto isso, confira no PJe ou em comunica.pje.jus.br."];
  }
  const filtrados = processo ? achados.filter((a) => chaveDoProcesso(a.item).includes(processo)) : achados;
  const doProcesso = processo ? ` do processo ${processo.length === 20 ? formatarCnj(processo) : processo}` : "";
  if (!filtrados.length) return [`⚖️ Nenhuma publicação no DJEN${doProcesso} nos últimos 5 dias úteis.\n\n${RODAPE}`];
  const titulo = `⚖️ *DJEN · ${plural(filtrados.length, "publicação", "publicações")}${doProcesso} nos últimos 5 dias úteis*`;
  const msgs = emPartes(
    titulo,
    agruparPorProcesso(filtrados.map((a) => a.item)).map((g) => blocoDoProcesso(g, ufs, deps.oabs.map((o) => o.numero))),
  );
  for (const a of filtrados) await deps.armazem.marcar(a.item, oabEmTexto(a.oab), { avisada: true }).catch(() => undefined);
  return msgs;
}
