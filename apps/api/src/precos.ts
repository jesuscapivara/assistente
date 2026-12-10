/**
 * Preço de verdade do Teo: o catálogo do código (planos.ts) com a promoção do plano por cima e o
 * cupom por cima dos dois, como no KoreOS (`precoDoPlano.js` e `services/billing/cupons.js` do
 * backend com Asaas). O admin define a promoção e os cupons; o código só define o preço cheio.
 *
 * O plano nunca é deduzido do valor (Lucas, 29/11/2026: com desconto, um Completo de R$ 39 não pode
 * virar Solo): ele vai na referência da assinatura no Asaas (cobranca.ts) e o valor é só o que se cobra.
 */
import type { Db } from "./db.js";
import { catalogo, ehCiclo, ehPlano, PLANOS, precoCentavos, precoDoNumeroExtra, precoDoPacote, temPacote, type Ciclo, type Plano } from "./planos.js";

export interface Promocao {
  plano: Plano;
  ativo: boolean;
  mensal_centavos: number | null;
  anual_centavos: number | null;
  rotulo: string | null;
  expira_em: Date | null;
}

export interface Cupom {
  codigo: string;
  descricao: string | null;
  tipo: "percentual" | "valor";
  /** Percentual (1 a 100) ou centavos descontados de cada cobrança com desconto. */
  valor: number;
  planos: Plano[];
  ciclos: Ciclo[];
  duracao: "primeira" | "cobrancas" | "sempre";
  cobrancas: number | null;
  valido_ate: Date | null;
  limite_usos: number | null;
  usos: number;
  ativo: boolean;
}

export type FormaDoCupom = "CREDIT_CARD" | "PIX" | "BOLETO";

/** Mínimo do Asaas por forma (visto na produção do KoreOS, 08/11/2026): R$ 5 no cartão, R$ 10 no Pix e no boleto. */
export const MINIMO_POR_FORMA: Record<FormaDoCupom, number> = { CREDIT_CARD: 500, PIX: 1000, BOLETO: 1000 };
const CODIGO_RE = /^[A-Z0-9][A-Z0-9_-]{2,29}$/;
/** A reserva do uso dura o prazo de uma tentativa de checkout (como no KoreOS). */
const PRAZO_RESERVA_DIAS = 10;

export const normalizarCodigo = (c: unknown) =>
  String(c ?? "")
    .trim()
    .toUpperCase();

/** Quantas cobranças levam desconto (null: todas). */
export function cobrancasComDesconto(c: Pick<Cupom, "duracao" | "cobrancas">): number | null {
  if (c.duracao === "sempre") return null;
  if (c.duracao === "cobrancas") return Math.max(1, Number(c.cobrancas) || 1);
  return 1;
}

export function textoDaDuracao(c: Pick<Cupom, "duracao" | "cobrancas">, ciclo: Ciclo): string {
  const n = cobrancasComDesconto(c);
  if (n === null) return "em todas as cobranças";
  if (n === 1) return ciclo === "anual" ? "no primeiro ano" : "no primeiro mês";
  return `nos ${n} primeiros ${ciclo === "anual" ? "anos" : "meses"}`;
}

/** O valor com o desconto (nunca abaixo do mínimo do Asaas para a forma). */
export function aplicarDesconto(centavos: number, c: Pick<Cupom, "tipo" | "valor">, forma: FormaDoCupom): number {
  const desconto = c.tipo === "percentual" ? Math.round((centavos * c.valor) / 100) : c.valor;
  return Math.max(MINIMO_POR_FORMA[forma] ?? 1000, centavos - desconto);
}

/** O fim do dia (AAAA-MM-DD) em Brasília, para a validade digitada no admin. */
function fimDoDiaEmSp(dia: string): Date {
  return new Date(new Date(`${dia}T23:59:59.999-03:00`).getTime());
}

/** Lê e confere o cupom que o admin mandou; devolve os campos limpos ou o erro. */
export function lerCupomDoAdmin(b: Record<string, unknown>, criando: boolean): { campos: Partial<Cupom> } | { erro: string } {
  const out: Partial<Cupom> = {};
  if (criando || b.codigo !== undefined) {
    const codigo = normalizarCodigo(b.codigo);
    if (!CODIGO_RE.test(codigo)) return { erro: "Código: de 3 a 30 letras, números, - ou _ (ex.: BLACKFRIDAY)." };
    out.codigo = codigo;
  }
  if (criando || b.tipo !== undefined || b.valor !== undefined) {
    if (b.tipo !== "percentual" && b.tipo !== "valor") return { erro: "Tipo: percentual ou valor." };
    const v = Number(b.valor);
    if (!(v > 0)) return { erro: "Informe o desconto." };
    if (b.tipo === "percentual" && v > 100) return { erro: "Percentual de 1 a 100." };
    out.tipo = b.tipo;
    // Percentual inteiro; valor em centavos.
    out.valor = Math.round(v);
  }
  if (b.descricao !== undefined) out.descricao = String(b.descricao ?? "").trim().slice(0, 80) || null;
  if (b.planos !== undefined) {
    const planos = (Array.isArray(b.planos) ? b.planos : []).filter(ehPlano);
    out.planos = planos.length === Object.keys(PLANOS).length ? [] : [...new Set(planos)];
  }
  if (b.ciclos !== undefined) {
    const ciclos = (Array.isArray(b.ciclos) ? b.ciclos : []).filter(ehCiclo);
    if (!ciclos.length) return { erro: "Escolha mensal, anual ou os dois." };
    out.ciclos = [...new Set(ciclos)];
  }
  if (criando || b.duracao !== undefined) {
    const d = (b.duracao ?? "primeira") as Cupom["duracao"];
    if (!["primeira", "cobrancas", "sempre"].includes(d)) return { erro: "Duração inválida." };
    out.duracao = d;
    if (d === "cobrancas") {
      const n = Number(b.cobrancas);
      if (!(n >= 2 && n <= 36)) return { erro: "Número de cobranças com desconto: de 2 a 36." };
      out.cobrancas = Math.round(n);
    } else out.cobrancas = null;
  }
  if (b.valido_ate !== undefined) {
    if (b.valido_ate === null || b.valido_ate === "") out.valido_ate = null;
    else {
      const s = String(b.valido_ate);
      const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? fimDoDiaEmSp(s) : new Date(s);
      if (Number.isNaN(d.getTime())) return { erro: "Validade inválida." };
      out.valido_ate = d;
    }
  }
  if (b.limite_usos !== undefined) {
    if (b.limite_usos === null || b.limite_usos === "") out.limite_usos = null;
    else {
      const n = Number(b.limite_usos);
      if (!(n >= 1)) return { erro: "Limite de usos: 1 ou mais (vazio é sem limite)." };
      out.limite_usos = Math.round(n);
    }
  }
  if (b.ativo !== undefined) out.ativo = Boolean(b.ativo);
  return { campos: out };
}

export type CupomValido = { ok: true; cupom: Cupom } | { ok: false; code: string; message: string };

export function criarPrecos(db: Db) {
  let promos = new Map<Plano, Promocao>();
  let lidoEm = 0;

  /** As promoções do banco, lidas de novo a cada 30 s (o admin muda e vale em seguida). */
  async function atualizar(forcar = false): Promise<void> {
    if (!forcar && Date.now() - lidoEm < 30_000) return;
    const r = await db.query<Promocao>("SELECT plano, ativo, mensal_centavos, anual_centavos, rotulo, expira_em FROM promocoes").catch(() => null);
    if (!r) return;
    promos = new Map(r.rows.filter((p) => ehPlano(p.plano)).map((p) => [p.plano, p]));
    lidoEm = Date.now();
  }

  function promocaoValendo(plano: Plano, agora = new Date()): Promocao | null {
    const p = promos.get(plano);
    if (!p?.ativo) return null;
    if (p.expira_em && new Date(p.expira_em) <= agora) return null;
    return p;
  }

  /** O preço do plano agora: o promocional, se houver e for mais barato que o cheio. */
  function precoDoPlano(plano: Plano, ciclo: Ciclo, agora = new Date()): number {
    const cheio = precoCentavos(plano, ciclo);
    const p = promocaoValendo(plano, agora);
    const v = p ? (ciclo === "anual" ? p.anual_centavos : p.mensal_centavos) : null;
    return v && v > 0 && v < cheio ? v : cheio;
  }

  /** O valor da assinatura (plano com promoção + pacote + números extras), sem cupom. */
  function valor(plano: Plano, ciclo: Ciclo, pacote: boolean, agora = new Date(), extras = 0): number {
    return precoDoPlano(plano, ciclo, agora) + (temPacote(plano, pacote) ? precoDoPacote(ciclo) : 0) + Math.max(0, extras) * precoDoNumeroExtra(ciclo);
  }

  /** O catálogo da tela, com o preço promocional de cada plano (null: sem promoção). */
  function catalogoComPromocao(agora = new Date()) {
    return catalogo().map((p) => {
      const pr = promocaoValendo(p.id, agora);
      const mensal = precoDoPlano(p.id, "mensal", agora);
      const anual = precoDoPlano(p.id, "anual", agora);
      return {
        ...p,
        promocao:
          pr && (mensal < p.mensal_centavos || anual < p.anual_centavos)
            ? { mensal_centavos: mensal < p.mensal_centavos ? mensal : null, anual_centavos: anual < p.anual_centavos ? anual : null, rotulo: pr.rotulo, expira_em: pr.expira_em }
            : null,
      };
    });
  }

  /** O cupom vale para esta pessoa, este plano e este ciclo agora? `chaves`: a conta e o CPF (hash). */
  async function cupomPara(codigo: unknown, plano: Plano, ciclo: Ciclo, chaves: string[], agora = new Date()): Promise<CupomValido> {
    const cod = normalizarCodigo(codigo);
    if (!cod) return { ok: false, code: "CUPOM_VAZIO", message: "Digite o código do cupom." };
    const c = (await db.query<Cupom>("SELECT * FROM cupons WHERE codigo = $1", [cod])).rows[0];
    if (!c || !c.ativo) return { ok: false, code: "CUPOM_INVALIDO", message: "Cupom não encontrado ou desativado." };
    if (c.valido_ate && new Date(c.valido_ate) < agora) return { ok: false, code: "CUPOM_VENCIDO", message: "Este cupom já venceu." };
    if (c.limite_usos !== null && c.usos >= c.limite_usos) return { ok: false, code: "CUPOM_ESGOTADO", message: "Este cupom já foi usado o máximo de vezes." };
    if (c.planos.length && !c.planos.includes(plano)) return { ok: false, code: "CUPOM_OUTRO_PLANO", message: "Este cupom não vale para este plano." };
    if (c.ciclos.length && !c.ciclos.includes(ciclo))
      return { ok: false, code: "CUPOM_OUTRO_CICLO", message: `Este cupom vale só para o plano ${c.ciclos.includes("anual") ? "anual" : "mensal"}.` };
    // Uma vez por pessoa: nem cancelando e assinando de novo, nem com outra conta e o mesmo CPF.
    if (chaves.length && (await db.query("SELECT 1 FROM cupons_usados WHERE codigo = $1 AND chave = ANY($2)", [cod, chaves])).rowCount)
      return { ok: false, code: "CUPOM_JA_USADO", message: "Você já usou este cupom." };
    return { ok: true, cupom: c };
  }

  /**
   * Reserva um uso antes de criar a cobrança. Com limite, a soma de usos pagos e reservas vivas fica
   * abaixo dele numa instrução só (a linha do cupom travada): duas compras juntas não passam do limite.
   * A mesma pessoa renova a própria reserva. Sem limite, não reserva.
   */
  async function reservar(c: Cupom, usuarioId: string, agora = new Date()): Promise<boolean> {
    if (c.limite_usos === null) return true;
    const ate = new Date(agora.getTime() + PRAZO_RESERVA_DIAS * 86400_000);
    await db.query("DELETE FROM cupons_reservas WHERE codigo = $1 AND ate < $2", [c.codigo, agora]);
    const r = await db.query(
      `WITH alvo AS (SELECT codigo, usos, limite_usos FROM cupons WHERE codigo = $1 AND ativo FOR UPDATE)
       INSERT INTO cupons_reservas (codigo, usuario_id, ate)
       SELECT $1, $2, $3 FROM alvo
        WHERE alvo.usos + (SELECT count(*) FROM cupons_reservas r WHERE r.codigo = $1 AND r.usuario_id <> $2 AND r.ate >= now()) < alvo.limite_usos
       ON CONFLICT (codigo, usuario_id) DO UPDATE SET ate = EXCLUDED.ate`,
      [c.codigo, usuarioId, ate],
    );
    return Boolean(r.rowCount);
  }

  async function liberarReserva(codigo: string, usuarioId: string): Promise<void> {
    await db.query("DELETE FROM cupons_reservas WHERE codigo = $1 AND usuario_id = $2", [normalizarCodigo(codigo), usuarioId]).catch(() => undefined);
  }

  /** Primeiro pagamento com o cupom: conta o uso uma vez por pessoa e troca a reserva pelo uso. */
  async function registrarUso(codigo: string, usuarioId: string, chaves: string[]): Promise<boolean> {
    const cod = normalizarCodigo(codigo);
    const novo = await db.query("INSERT INTO cupons_usados (codigo, chave) VALUES ($1, $2) ON CONFLICT DO NOTHING", [cod, `u:${usuarioId}`]);
    for (const k of chaves) await db.query("INSERT INTO cupons_usados (codigo, chave) VALUES ($1, $2) ON CONFLICT DO NOTHING", [cod, k]);
    if (novo.rowCount) await db.query("UPDATE cupons SET usos = usos + 1 WHERE codigo = $1", [cod]);
    await liberarReserva(cod, usuarioId);
    return Boolean(novo.rowCount);
  }

  // ---- admin ----
  async function listarPromocoes() {
    await atualizar(true);
    return (Object.keys(PLANOS) as Plano[]).map((plano) => ({
      plano,
      nome: PLANOS[plano].nome,
      cheio_mensal_centavos: precoCentavos(plano, "mensal"),
      cheio_anual_centavos: precoCentavos(plano, "anual"),
      promocao: promos.get(plano) ?? null,
      valendo: Boolean(promocaoValendo(plano)),
    }));
  }

  async function salvarPromocao(plano: Plano, b: Record<string, unknown>, quem: string): Promise<{ ok: true } | { ok: false; erro: string }> {
    const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Math.round(Number(v)));
    const mensal = num(b.mensal_centavos);
    const anual = num(b.anual_centavos);
    for (const [v, ciclo] of [[mensal, "mensal"], [anual, "anual"]] as const) {
      if (v === null) continue;
      if (!Number.isFinite(v) || v < 500) return { ok: false, erro: `Preço ${ciclo} promocional: no mínimo R$ 5,00.` };
      if (v >= precoCentavos(plano, ciclo)) return { ok: false, erro: `O preço ${ciclo} promocional precisa ser menor que o cheio.` };
    }
    const ativo = Boolean(b.ativo);
    if (ativo && mensal === null && anual === null) return { ok: false, erro: "Informe o preço promocional mensal, anual ou os dois." };
    let expira: Date | null = null;
    if (b.expira_em) {
      const s = String(b.expira_em);
      expira = /^\d{4}-\d{2}-\d{2}$/.test(s) ? fimDoDiaEmSp(s) : new Date(s);
      if (Number.isNaN(expira.getTime())) return { ok: false, erro: "Validade inválida." };
    }
    await db.query(
      `INSERT INTO promocoes (plano, ativo, mensal_centavos, anual_centavos, rotulo, expira_em, atualizado_por, atualizado_em)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now())
       ON CONFLICT (plano) DO UPDATE SET ativo = $2, mensal_centavos = $3, anual_centavos = $4, rotulo = $5, expira_em = $6, atualizado_por = $7, atualizado_em = now()`,
      [plano, ativo, mensal, anual, b.rotulo ? String(b.rotulo).trim().slice(0, 40) : null, expira, quem],
    );
    await atualizar(true);
    return { ok: true };
  }

  async function listarCupons() {
    return (
      await db.query<Cupom & { reservas: number }>(
        "SELECT c.*, (SELECT count(*)::int FROM cupons_reservas r WHERE r.codigo = c.codigo AND r.ate >= now()) AS reservas FROM cupons c ORDER BY c.criado_em DESC",
      )
    ).rows;
  }

  async function criarCupom(b: Record<string, unknown>, quem: string): Promise<{ ok: true; cupom: Cupom } | { ok: false; erro: string }> {
    const r = lerCupomDoAdmin(b, true);
    if ("erro" in r) return { ok: false, erro: r.erro };
    const c = r.campos;
    const ins = await db.query<Cupom>(
      `INSERT INTO cupons (codigo, descricao, tipo, valor, planos, ciclos, duracao, cobrancas, valido_ate, limite_usos, ativo, criado_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11, true), $12) ON CONFLICT (codigo) DO NOTHING RETURNING *`,
      [c.codigo, c.descricao ?? null, c.tipo, c.valor, c.planos ?? [], c.ciclos ?? ["mensal", "anual"], c.duracao, c.cobrancas ?? null, c.valido_ate ?? null, c.limite_usos ?? null, c.ativo ?? null, quem],
    );
    if (!ins.rows[0]) return { ok: false, erro: "Já existe um cupom com esse código." };
    return { ok: true, cupom: ins.rows[0] };
  }

  /** Muda um cupom (o código não muda depois de criado; desligar é `ativo: false`, sem apagar o histórico). */
  async function alterarCupom(codigo: string, b: Record<string, unknown>): Promise<{ ok: true; cupom: Cupom } | { ok: false; erro: string; status?: number }> {
    const { codigo: _c, ...resto } = b;
    const r = lerCupomDoAdmin(resto, false);
    if ("erro" in r) return { ok: false, erro: r.erro };
    const campos = Object.entries(r.campos).filter(([k]) => k !== "codigo");
    if (!campos.length) return { ok: false, erro: "Nada para mudar." };
    const sets = campos.map(([k], i) => `${k} = $${i + 2}`).join(", ");
    const up = await db.query<Cupom>(`UPDATE cupons SET ${sets} WHERE codigo = $1 RETURNING *`, [normalizarCodigo(codigo), ...campos.map(([, v]) => v)]);
    if (!up.rows[0]) return { ok: false, erro: "Cupom não encontrado.", status: 404 };
    return { ok: true, cupom: up.rows[0] };
  }

  return {
    atualizar,
    precoDoPlano,
    valor,
    catalogoComPromocao,
    cupomPara,
    reservar,
    liberarReserva,
    registrarUso,
    listarPromocoes,
    salvarPromocao,
    listarCupons,
    criarCupom,
    alterarCupom,
  };
}

export type Precos = ReturnType<typeof criarPrecos>;
