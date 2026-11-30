/**
 * DJEN pela OAB do dono (publicacoes.ts), com fetch falso (sem rede) e o armazém em memória.
 * O armazém do Postgres roda o mesmo roteiro no fim, com DATABASE_URL_TESTE.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ambienteDoAssistente, type Assistente } from "../src/assistentes.js";
import { criarCofre } from "../src/cofre.js";
import { lerComando } from "../src/controle.js";
import { abrirDb, migrar, type Db } from "../src/db.js";
import { classificarAto, criarDjen, lerOab, lerOabs, textoLimpo, ufDoTribunal, type ItemDjen } from "../src/djen.js";
import {
  agruparPorProcesso,
  armazemPg,
  consultarPublicacoes,
  emPartes,
  inicioDosDiasUteis,
  lerComandoPublicacoes,
  mensagensDoAviso,
  RODAPE,
  varrerDjen,
  type ArmazemDjen,
  type DepsPublicacoes,
  type VistaDjen,
} from "../src/publicacoes.js";

const SP = "America/Sao_Paulo";
// Segunda, 30/11/2026, 08:00 em Brasília.
const SEGUNDA = new Date("2026-11-30T11:00:00Z");
const TERCA = new Date("2026-12-01T11:00:00Z");
const QUARTA = new Date("2026-12-02T11:00:00Z");
const SABADO = new Date("2026-12-05T11:00:00Z");

let seq = 0;
function item(p: Partial<ItemDjen> & { processo: string }): ItemDjen {
  seq++;
  const { processo, ...resto } = p;
  return {
    id: 1000 + seq,
    hash: `h${seq}`,
    data_disponibilizacao: "2026-11-27",
    siglaTribunal: "TJPE",
    tipoComunicacao: "Intimação",
    nomeOrgao: "2ª Vara Cível da Comarca de Petrolina",
    tipoDocumento: "Despacho",
    texto: "<p>Intime-se a parte autora para se manifestar sobre a contestação.</p>",
    numero_processo: processo.replace(/\D/g, ""),
    numeroprocessocommascara: processo,
    link: "https://pje.tjpe.jus.br/doc/123",
    ...resto,
  };
}

/** O DJEN falso: devolve o que estiver em `itens` (a janela de datas fica com a API de verdade). */
function djenFalso() {
  const estado = { itens: [] as ItemDjen[], falhar: false, chamadas: [] as string[], status429: 0 };
  const fetcher = (async (url: string) => {
    estado.chamadas.push(String(url));
    if (estado.falhar) throw new Error("ECONNRESET");
    if (estado.status429 > 0) {
      estado.status429--;
      return new Response("", { status: 429 });
    }
    return new Response(JSON.stringify({ status: "success", count: estado.itens.length, items: estado.itens }), { status: 200 });
  }) as unknown as typeof fetch;
  return { estado, djen: criarDjen({ fetcher, dormir: async () => undefined }) };
}

function armazemMemoria(): ArmazemDjen & { linhas: Map<string, VistaDjen & { id: number }> } {
  const est = new Map<string, string>();
  const linhas = new Map<string, VistaDjen & { id: number }>();
  return {
    linhas,
    lerEstado: async (k) => est.get(k) ?? null,
    gravarEstado: async (k, v) => void est.set(k, v),
    vista: async (hash, id) => linhas.get(hash) ?? [...linhas.values()].find((l) => l.id === id) ?? null,
    marcar: async (i, _oab, f) => {
      const v = linhas.get(i.hash);
      linhas.set(i.hash, { id: i.id, avisada: Boolean(v?.avisada || f.avisada), cancelada_avisada: Boolean(v?.cancelada_avisada || f.canceladaAvisada) });
      if (f.canceladaAvisada) for (const l of linhas.values()) if (l.id === i.id) l.cancelada_avisada = true;
    },
    limpar: async () => undefined,
  };
}

function montar(armazem: ArmazemDjen = armazemMemoria()) {
  const { estado, djen } = djenFalso();
  const avisos: string[] = [];
  const deps: DepsPublicacoes = { djen, armazem, oabs: [{ uf: "PE", numero: "33226" }], fuso: SP, avisar: async (t) => void avisos.push(t), log: () => undefined };
  return { estado, avisos, deps };
}

const PROC_PE = "0001234-56.2026.8.17.0001";
const PROC_TRF = "0800123-45.2026.4.05.8300";
const PROC_CE = "0204567-89.2026.8.06.0001";

describe("OAB e comando", () => {
  it("valida a OAB: UF de verdade e número", () => {
    expect(lerOab("PE:33226")).toEqual({ uf: "PE", numero: "33226" });
    expect(lerOab("pe 33.226")).toEqual({ uf: "PE", numero: "33226" });
    expect(lerOab("33226/PE")).toEqual({ uf: "PE", numero: "33226" });
    expect(lerOab("OAB/PE 33226")).toEqual({ uf: "PE", numero: "33226" });
    expect(lerOab("SP:123456A")).toEqual({ uf: "SP", numero: "123456A" });
    for (const ruim of ["XX:1234", "PE:", "PE:abc", "33226", "PER:1", "PE:123456789", ""]) expect(lerOab(ruim)).toBeNull();
    expect(lerOabs(["PE:33226", "pe 33226", "CE:9999", "ZZ:1"])).toEqual({ oabs: [{ uf: "PE", numero: "33226" }, { uf: "CE", numero: "9999" }], invalidas: ["ZZ:1"] });
    expect(lerOabs("PE:33226,CE:9999").oabs).toHaveLength(2);
  });

  it("'publicações' e 'djen' são comando, com número de processo opcional", () => {
    expect(lerComandoPublicacoes("publicações")).toEqual({});
    expect(lerComandoPublicacoes("Publicacoes")).toEqual({});
    expect(lerComandoPublicacoes("djen 0001234-56.2026.8.17.0001")).toEqual({ processo: "00012345620268170001" });
    expect(lerComandoPublicacoes("publicações do processo 0001234-56.2026.8.17.0001")).toEqual({ processo: "00012345620268170001" });
    expect(lerComandoPublicacoes("publicações da Ana")).toBeNull();
    expect(lerComando("publicações")).toEqual({ tipo: "publicacoes", texto: "publicações" });
    expect(lerComando("intimações 0001234-56.2026.8.17.0001")).toMatchObject({ tipo: "publicacoes", processo: "00012345620268170001" });
  });

  it("UF do tribunal, teor limpo e ato classificado sem IA", () => {
    expect(ufDoTribunal("TJPE")).toBe("PE");
    expect(ufDoTribunal("TRT6")).toBe("PE");
    expect(ufDoTribunal("TRF5")).toBeNull();
    expect(textoLimpo("<p>Intime-se&nbsp;a parte.</p><br>Cumpra-se")).toBe("Intime-se a parte.\nCumpra-se");
    expect(classificarAto({ tipoDocumento: "Sentença", texto: "" })).toBe("Sentença");
    expect(classificarAto({ tipoDocumento: "Ato Ordinatório", texto: "Fica designada audiência de conciliação para o dia 10/12" })).toBe("Audiência");
    expect(classificarAto({ tipoDocumento: "Intimação", texto: "Julgo procedente o pedido" })).toBe("Sentença");
    expect(classificarAto({ tipoDocumento: "Decisão", texto: "Defiro a tutela" })).toBe("Decisão");
  });

  it("os últimos 5 dias úteis pulam o fim de semana", () => {
    // Segunda 30/11: segunda, sexta, quinta, quarta, terça → começa na terça 24/11.
    expect(inicioDosDiasUteis(SEGUNDA, SP, 5)).toBe("2026-11-24");
  });

  it("o processo recebe TEO_OABS só no perfil advogado", () => {
    const cofre = criarCofre("segredo-de-teste-com-mais-de-32-caracteres");
    const a = {
      id: "abc123abc123", nome: "Douglas", numero: "5581999990000", esquema: "a_abc123abc123",
      senha_db: cofre.cifrar("s"), token_instancia: cofre.cifrar("t"), webhook_token: cofre.cifrar("tok-webhook-1234567"), porta: 3101,
    } as Assistente;
    const o = { cofre, urlDoBanco: "postgres://p:s@db:5432/x", evolutionUrl: "http://evo", hostInterno: "api" };
    expect(ambienteDoAssistente(a, o, {}, [], { perfil: "advogado", oabs: ["PE:33226", "CE:9999"] }).TEO_OABS).toBe("PE:33226,CE:9999");
    expect(ambienteDoAssistente(a, o, {}, [], { perfil: "geral", oabs: ["PE:33226"] }).TEO_OABS).toBeUndefined();
    // O Fólio: perfil fixo em advogado vale por cima da escolha.
    expect(ambienteDoAssistente(a, o, { PERFIL_FIXO: "advogado" }, [], { perfil: "geral", oabs: ["PE:33226"] }).TEO_OABS).toBe("PE:33226");
    expect(ambienteDoAssistente(a, o, {}, [], { perfil: "advogado", oabs: [] }).TEO_OABS).toBeUndefined();
  });
});

describe("mensagem", () => {
  it("agrupa por processo, marca o que é de fora e termina com o rodapé", () => {
    const itens = [
      item({ processo: PROC_PE, tipoDocumento: "Despacho", data_disponibilizacao: "2026-11-27" }),
      item({ processo: PROC_PE, tipoDocumento: "Decisão", texto: "Defiro o pedido de tutela de urgência. " + "x".repeat(400), data_disponibilizacao: "2026-11-28" }),
      item({ processo: PROC_TRF, siglaTribunal: "TRF5", nomeOrgao: "3ª Vara Federal de Pernambuco", tipoDocumento: "Sentença", texto: "Julgo procedente" }),
    ];
    expect(agruparPorProcesso(itens).map((g) => g.length)).toEqual([2, 1]);
    const [m] = mensagensDoAviso(itens, [], ["PE"]);
    expect(m.startsWith("⚖️ *DJEN · 3 publicações novas*")).toBe(true);
    expect(m.match(new RegExp(PROC_PE.replace(/\./g, "\\."), "g"))).toHaveLength(1);
    expect(m).toContain(`📁 *${PROC_TRF}* · 📍 fora de PE`);
    expect(m).not.toContain(`📁 *${PROC_PE}* · 📍`);
    expect(m).toContain("🏛️ TJPE · 2ª Vara Cível da Comarca de Petrolina");
    expect(m).toContain("• *Decisão* · Intimação · 28/11");
    expect(m).toContain("🔗 https://pje.tjpe.jus.br/doc/123");
    expect(m).not.toContain("<p>");
    // Trecho curto: ~200 caracteres.
    const trecho = m.split("\n").find((l) => l.includes("Defiro"))!;
    expect(trecho.length).toBeLessThan(215);
    expect(m.endsWith(RODAPE)).toBe(true);
  });

  it("teor com cara de comando não vira comando nem leva link", () => {
    const [m] = mensagensDoAviso([item({ processo: PROC_PE, texto: "ok 12 e feito 3 http://mal.example/x *negrito*" })], [], ["PE"]);
    expect(m).not.toMatch(/ok 12|feito 3|mal\.example/);
  });

  it("quebra em várias mensagens quando não cabe no grupo", () => {
    const blocos = Array.from({ length: 30 }, (_, i) => `bloco ${i} ${"y".repeat(300)}`);
    const partes = emPartes("⚖️ *DJEN · 30 publicações novas*", blocos);
    expect(partes.length).toBeGreaterThan(1);
    for (const p of partes) expect(p.length).toBeLessThanOrEqual(3500);
    expect(partes.filter((p) => p.includes(RODAPE))).toHaveLength(1);
    expect(partes.at(-1)!.endsWith(RODAPE)).toBe(true);
    expect(partes[1]).toContain(`continuação 2/${partes.length}`);
    expect(partes.join("").match(/bloco \d+/g)).toHaveLength(30);
  });
});

/** O roteiro inteiro, com qualquer armazém (memória ou Postgres). */
function roteiro(novoArmazem: () => Promise<ArmazemDjen> | ArmazemDjen) {
  let s: ReturnType<typeof montar>;
  beforeEach(async () => {
    s = montar(await novoArmazem());
  });

  it("primeira varredura: não despeja, manda o resumo com os de fora; depois, nada repetido", async () => {
    s.estado.itens = [
      item({ processo: PROC_PE }),
      item({ processo: PROC_PE, tipoDocumento: "Decisão" }),
      item({ processo: PROC_TRF, siglaTribunal: "TRF5", tipoDocumento: "Sentença" }),
      item({ processo: PROC_CE, siglaTribunal: "TJCE" }),
    ];
    expect(await varrerDjen(s.deps, SEGUNDA)).toBe(0);
    expect(s.avisos).toHaveLength(1);
    expect(s.avisos[0]).toContain("Comecei a acompanhar o DJEN pela OAB/PE 33226");
    expect(s.avisos[0]).toContain("4 publicações nos últimos 7 dias, 2 fora de Pernambuco (2 processos):");
    expect(s.avisos[0]).toContain(`📁 *${PROC_TRF}* · TRF5 · 27/11`);
    expect(s.avisos[0]).toContain("Sentença");
    expect(s.avisos[0]).toContain(`📁 *${PROC_CE}* · TJCE`);
    expect(s.avisos[0]).not.toContain(`📁 *${PROC_PE}*`);
    // A janela da primeira é de 7 dias.
    expect(s.estado.chamadas[0]).toContain("dataDisponibilizacaoInicio=2026-11-23");
    expect(s.estado.chamadas[0]).toContain("numeroOab=33226");
    expect(s.estado.chamadas[0]).toContain("ufOab=PE");

    expect(await varrerDjen(s.deps, TERCA)).toBe(0);
    expect(s.avisos).toHaveLength(1);
    expect(s.estado.chamadas[1]).toContain("dataDisponibilizacaoInicio=2026-11-26");
  });

  it("dedupe: avisa só o novo, uma vez, agrupado por processo", async () => {
    s.estado.itens = [item({ processo: PROC_PE })];
    await varrerDjen(s.deps, SEGUNDA);
    s.estado.itens.push(
      item({ processo: PROC_CE, siglaTribunal: "TJCE", tipoDocumento: "Despacho" }),
      item({ processo: PROC_CE, siglaTribunal: "TJCE", tipoDocumento: "Decisão" }),
    );
    expect(await varrerDjen(s.deps, TERCA)).toBe(2);
    expect(s.avisos).toHaveLength(2);
    expect(s.avisos[1]).toMatch(/^⚖️ \*DJEN · 2 publicações novas\*/);
    expect(s.avisos[1]).toContain(`📁 *${PROC_CE}* · 📍 fora de PE`);
    expect(s.avisos[1]).not.toContain(PROC_PE);
    expect(s.avisos[1].match(/📁/g)).toHaveLength(1);
    expect(await varrerDjen(s.deps, QUARTA)).toBe(0);
    expect(s.avisos).toHaveLength(2);
  });

  it("cancelada: avisa se já tinha sido avisada; senão, some calada", async () => {
    const visto = item({ processo: PROC_PE });
    s.estado.itens = [visto];
    await varrerDjen(s.deps, SEGUNDA);
    s.estado.itens = [
      { ...visto, ativo: false, data_cancelamento: "2026-11-30", motivo_cancelamento: "Publicado em duplicidade" },
      item({ processo: PROC_CE, siglaTribunal: "TJCE", ativo: false, motivo_cancelamento: "Erro material" }),
    ];
    expect(await varrerDjen(s.deps, TERCA)).toBe(1);
    expect(s.avisos[1]).toMatch(/^⚖️ \*DJEN · 1 cancelada\*/);
    expect(s.avisos[1]).toContain(`🚫 *Cancelada pelo tribunal*`);
    expect(s.avisos[1]).toContain(`${PROC_PE} · TJPE · Despacho de 27/11 — Publicado em duplicidade`);
    expect(s.avisos[1]).not.toContain(PROC_CE);
    expect(await varrerDjen(s.deps, QUARTA)).toBe(0);
    expect(s.avisos).toHaveLength(2);
  });

  it("fim de semana não consulta", async () => {
    expect(await varrerDjen(s.deps, SABADO)).toBe(0);
    expect(s.estado.chamadas).toHaveLength(0);
  });

  it("DJEN fora: só log; avisa depois de um dia útil inteiro, uma vez, e quando volta", async () => {
    s.estado.itens = [item({ processo: PROC_PE })];
    await varrerDjen(s.deps, SEGUNDA);
    s.estado.falhar = true;
    expect(await varrerDjen(s.deps, TERCA)).toBe(0);
    expect(await varrerDjen(s.deps, new Date("2026-12-01T21:00:00Z"))).toBe(0);
    expect(s.avisos).toHaveLength(1);
    await varrerDjen(s.deps, QUARTA);
    expect(s.avisos).toHaveLength(2);
    expect(s.avisos[1]).toContain("não consigo consultar as publicações desde 01/12");
    await varrerDjen(s.deps, new Date("2026-12-02T16:00:00Z"));
    expect(s.avisos).toHaveLength(2);
    s.estado.falhar = false;
    await varrerDjen(s.deps, new Date("2026-12-02T21:00:00Z"));
    expect(s.avisos.at(-1)).toContain("DJEN* voltou a responder");
  });

  it("429: espera e tenta de novo", async () => {
    s.estado.status429 = 2;
    s.estado.itens = [item({ processo: PROC_PE })];
    await varrerDjen(s.deps, SEGUNDA);
    expect(s.estado.chamadas).toHaveLength(3);
    expect(s.avisos[0]).toContain("1 publicação nos últimos 7 dias, 0 fora de Pernambuco.");
  });

  it("comando: últimos 5 dias úteis, com filtro por processo", async () => {
    s.estado.itens = [item({ processo: PROC_PE }), item({ processo: PROC_TRF, siglaTribunal: "TRF5" })];
    const todas = await consultarPublicacoes(s.deps, undefined, SEGUNDA);
    expect(todas[0]).toMatch(/^⚖️ \*DJEN · 2 publicações nos últimos 5 dias úteis\*/);
    expect(s.estado.chamadas[0]).toContain("dataDisponibilizacaoInicio=2026-11-24");
    const uma = await consultarPublicacoes(s.deps, "08001234520264058300", SEGUNDA);
    expect(uma[0]).toContain(`do processo ${PROC_TRF}`);
    expect(uma[0]).not.toContain(PROC_PE);
    expect((await consultarPublicacoes(s.deps, "99999999999999999999", SEGUNDA))[0]).toMatch(/^⚖️ Nenhuma publicação no DJEN do processo/);
    s.estado.falhar = true;
    expect((await consultarPublicacoes(s.deps, undefined, SEGUNDA))[0]).toMatch(/não respondeu agora/);
  });
}

describe("varredura (armazém em memória)", () => {
  roteiro(() => armazemMemoria());
});

const URL_TESTE = process.env.DATABASE_URL_TESTE;
describe.skipIf(!URL_TESTE)("varredura (Postgres)", () => {
  let db: Db;
  beforeAll(async () => {
    db = abrirDb(URL_TESTE!);
    await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrar(db);
  });
  afterAll(async () => {
    await db.end();
  });
  roteiro(async () => {
    await db.query("TRUNCATE djen_vistas; DELETE FROM estado WHERE chave LIKE 'djen:%'");
    return armazemPg(db);
  });
});
