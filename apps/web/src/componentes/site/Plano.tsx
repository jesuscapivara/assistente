"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CATALOGO_PADRAO, precoNoCard, TEXTO_DO_PLANO, type Ciclo, type IdPlano, type PlanoDoCatalogo } from "@/lib/planosTeo";
import { DIAS_GARANTIA } from "./constantes";

/** Lembra no navegador o plano que a pessoa escolheu no site: a tela de assinar abre nele. */
export const CHAVE_PLANO_ESCOLHIDO = "teo_plano_escolhido";

/**
 * Os três planos do Teo, com a chave mensal/anual (o anual custa 10 mensais). Plano que a API
 * marcar como indisponível aparece como "em breve" (o Duo esteve assim até 09/12/2026).
 */
export function Plano() {
  const [ciclo, setCiclo] = useState<Ciclo>("anual");
  // Começa no preço cheio (o do código) e troca pelo da API, que traz a promoção do dia (ex.: Fundador).
  const [catalogo, setCatalogo] = useState<PlanoDoCatalogo[]>(CATALOGO_PADRAO);
  // Vagas da turma (TEO_VAGAS na API); null: sem limite, nada aparece.
  const [vagas, setVagas] = useState<{ total: number; restantes: number } | null>(null);
  useEffect(() => {
    void (async () => {
      const r = await fetch("/api/teo/catalogo").catch(() => null);
      const j = r?.ok ? ((await r.json().catch(() => null)) as { planos?: PlanoDoCatalogo[]; vagas?: { total: number; restantes: number } | null } | null) : null;
      if (j?.planos?.length) setCatalogo(j.planos);
      if (j?.vagas) setVagas(j.vagas);
    })();
  }, []);
  const escolher = (plano: IdPlano) => {
    try {
      localStorage.setItem(CHAVE_PLANO_ESCOLHIDO, JSON.stringify({ plano, ciclo }));
    } catch {
      /* navegador sem armazenamento: a tela de assinar abre no Solo */
    }
  };
  return (
    <div className="planos">
      <div className="ciclo" role="radiogroup" aria-label="Forma de pagar">
        {(["mensal", "anual"] as const).map((c) => (
          <button key={c} type="button" role="radio" aria-checked={ciclo === c} className={ciclo === c ? "ativo" : ""} onClick={() => setCiclo(c)}>
            {c === "mensal" ? "Mensal" : "Anual"}
            {c === "anual" ? <span className="presente">2 meses grátis</span> : null}
          </button>
        ))}
      </div>
      <div className="planos-grade">
        {catalogo.map((p) => {
          const t = TEXTO_DO_PLANO[p.id];
          const preco = precoNoCard(p, ciclo);
          return (
            <article key={p.id} className={`plano${p.id === "completo" ? " destaque" : ""}${p.disponivel ? "" : " breve"}`} aria-labelledby={`plano-${p.id}`}>
              {!p.disponivel ? <span className="selo">Em breve</span> : p.id === "completo" ? <span className="selo">Sem precisar de IA</span> : null}
              <div>
                <p className="sup">{t.paraQuem}</p>
                <h3 id={`plano-${p.id}`}>{p.nome}</h3>
                {preco.rotulo ? (
                  <p className="promo" style={{ marginTop: 10 }}>
                    🏷️ {preco.rotulo} · preço travado enquanto assinar
                  </p>
                ) : null}
                {preco.riscado ? <s className="riscado">{preco.riscado}</s> : null}
                <div className="preco" style={{ marginTop: preco.riscado ? 2 : 12 }}>
                  {preco.grande}
                  <small> {preco.pequeno}</small>
                </div>
                <p className="sup" style={{ marginTop: 10 }}>
                  {t.frase}
                </p>
              </div>
              <ul role="list">
                {t.itens.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
              {p.id !== "completo" ? (
                <p className="sup">
                  ＋ Opcional: <strong>Teo responde no WhatsApp</strong>, {ciclo === "anual" ? "R$ 290 por ano" : "R$ 29/mês"}
                </p>
              ) : null}
              {p.disponivel ? (
                <Link className="btn lima" href="/cadastro" onClick={() => escolher(p.id)}>
                  Começar no {p.nome} →
                </Link>
              ) : (
                <span className="btn" aria-disabled="true">
                  Chega em breve
                </span>
              )}
            </article>
          );
        })}
      </div>
      {vagas ? (
        <p className={`vagas${vagas.restantes === 0 ? " cheia" : ""}`}>
          {vagas.restantes > 0
            ? `🎟️ Turma de fundadores: ${vagas.restantes === 1 ? "resta 1 vaga" : `restam ${vagas.restantes} vagas`} de ${vagas.total}.`
            : "🎟️ A turma de fundadores está cheia. Crie a sua conta para entrar na lista de espera da próxima."}
        </p>
      ) : null}
      <p className="sup planos-rodape">Pix, boleto ou cartão · sem fidelidade · {DIAS_GARANTIA} dias de garantia em todos os planos</p>
    </div>
  );
}
