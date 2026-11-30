"use client";

/**
 * Demonstração da landing: um celular com o grupo "🤖 Teo" do WhatsApp, em que a pessoa vê o Teo
 * agir de ponta a ponta (chega a mensagem de alguém, o Teo avisa, prepara o rascunho, espera o ok).
 * É encenação com nomes inventados: nada aqui fala com a API. Os textos seguem os do produto
 * (controle.ts, rascunho.ts, orcamentos.ts), para a pessoa reconhecer depois no grupo de verdade.
 */
import { useEffect, useRef, useState } from "react";

type Fala =
  | { tipo: "chega"; quem: string; texto: string }
  | { tipo: "teo"; texto: string; ic?: string; alerta?: boolean }
  | { tipo: "dono"; texto: string };

interface Cena {
  id: string;
  rotulo: string;
  ic: string;
  falas: Fala[];
}

const CENAS: Cena[] = [
  {
    id: "esperando",
    rotulo: "Alguém esperando",
    ic: "⏳",
    falas: [
      { tipo: "chega", quem: "Carla Mendes", texto: "Oi! Conseguiu ver o orçamento da reforma?" },
      { tipo: "teo", ic: "⏳", texto: "A *Carla* está esperando você desde quinta. Ela pergunta do orçamento da reforma, que você prometeu mandar." },
      { tipo: "dono", texto: "responde a Carla" },
      { tipo: "teo", ic: "✉️", texto: "Rascunho #12 para *Carla*:\n“Oi Carla! Desculpa a demora. Te mando o orçamento até amanhã às 12h, combinado?”\n`ok 12` envia · `ajusta 12` · `descarta 12`" },
      { tipo: "dono", texto: "ok 12" },
      { tipo: "teo", ic: "✅", texto: "Enviado para a Carla. Aviso você quando ela responder." },
    ],
  },
  {
    id: "orcamento",
    rotulo: "Orçamento parado",
    ic: "💼",
    falas: [
      { tipo: "teo", ic: "💼", texto: "Orçamento parado: você mandou a proposta de *R$ 4.800* ao *Bruno* há 3 dias e ele não respondeu." },
      { tipo: "dono", texto: "responde" },
      { tipo: "teo", ic: "✉️", texto: "Rascunho #13 para *Bruno*:\n“Oi Bruno, tudo bem? Ficou alguma dúvida na proposta? Se quiser, ajusto o prazo.”\n`ok 13` envia · `ajusta 13` · `descarta 13`" },
      { tipo: "dono", texto: "ajusta 13 mais curto" },
      { tipo: "teo", ic: "✉️", texto: "Rascunho #13 para *Bruno*:\n“Oi Bruno! Alguma dúvida na proposta?”\n`ok 13` envia" },
      { tipo: "dono", texto: "ok 13" },
      { tipo: "teo", ic: "✅", texto: "Enviado para o Bruno." },
    ],
  },
  {
    id: "golpe",
    rotulo: "Cheiro de golpe",
    ic: "⚠️",
    falas: [
      { tipo: "chega", quem: "+55 11 9xxxx-0193", texto: "Oi, é a Ana, mudei de número. Me faz um pix de 900 hoje?" },
      { tipo: "teo", ic: "⚠️", alerta: true, texto: "Atenção: um número novo diz ser a *Ana* e pede um pix. Parece golpe. Confirme por ligação antes." },
      { tipo: "dono", texto: "ignora" },
      { tipo: "teo", ic: "🙈", texto: "Ignorado. Não vou mais lembrar dessa conversa." },
    ],
  },
  {
    id: "pendencias",
    rotulo: "O que tem pendente?",
    ic: "📋",
    falas: [
      { tipo: "dono", texto: "pendencias" },
      { tipo: "teo", ic: "📋", texto: "*Pendências de hoje*\n⏳ 3 pessoas esperando você\n🤝 2 promessas suas vencendo\n💼 1 orçamento sem resposta\n📅 Reunião com a Carla às 14h" },
      { tipo: "dono", texto: "quem tá esperando?" },
      { tipo: "teo", ic: "⏳", texto: "1. *Carla*, desde quinta (orçamento)\n2. *Paulo*, ontem (a planta revisada)\n3. *Júlia*, hoje cedo (horário de sexta)\n`responde 1` prepara o rascunho" },
    ],
  },
];

/** *negrito* e `código`, como no WhatsApp. */
function Formatado({ texto }: { texto: string }) {
  const partes = texto.split(/(\*[^*]+\*|`[^`]+`)/g);
  return (
    <>
      {partes.map((p, i) =>
        p.startsWith("*") && p.endsWith("*") ? (
          <b key={i}>{p.slice(1, -1)}</b>
        ) : p.startsWith("`") && p.endsWith("`") ? (
          <code key={i}>{p.slice(1, -1)}</code>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

const PAUSA = { chega: 1400, teo: 2200, dono: 1300 } as const;

export function DemoWhatsApp() {
  const [cena, setCena] = useState(0);
  const [mostradas, setMostradas] = useState(0);
  const [digitando, setDigitando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const falas = CENAS[cena].falas;

  // Avança uma fala por vez; antes de cada fala do Teo, mostra "digitando".
  useEffect(() => {
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (parado) {
      setMostradas(falas.length);
      return;
    }
    if (mostradas >= falas.length) return;
    const prox = falas[mostradas];
    const espera = mostradas === 0 ? 600 : PAUSA[falas[mostradas - 1].tipo];
    let t2: ReturnType<typeof setTimeout> | undefined;
    const t1 = setTimeout(() => {
      if (prox.tipo === "teo") {
        setDigitando(true);
        t2 = setTimeout(() => (setDigitando(false), setMostradas((n) => n + 1)), 900);
      } else setMostradas((n) => n + 1);
    }, espera);
    return () => (clearTimeout(t1), t2 && clearTimeout(t2));
  }, [mostradas, falas]);

  useEffect(() => {
    const el = fim.current?.parentElement;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [mostradas, digitando]);

  const trocar = (i: number) => {
    setCena(i);
    setMostradas(0);
    setDigitando(false);
  };
  const terminou = mostradas >= falas.length;

  return (
    <div className="dz">
      <div className="dz-cenas" role="tablist" aria-label="Escolha uma situação">
        {CENAS.map((c, i) => (
          <button key={c.id} type="button" role="tab" aria-selected={i === cena} className={i === cena ? "on" : ""} onClick={() => trocar(i)}>
            <span aria-hidden="true">{c.ic}</span> {c.rotulo}
          </button>
        ))}
      </div>

      <div className="dz-celular" aria-live="polite">
        <div className="dz-topo">
          <span className="dz-avatar" aria-hidden="true">
            🤖
          </span>
          <span>
            <b>🤖 Teo</b>
            <small>{digitando ? "Teo está digitando…" : "você, Teo"}</small>
          </span>
        </div>
        <div className="dz-chat">
          {falas.slice(0, mostradas).map((f, i) =>
            f.tipo === "chega" ? (
              <div key={`${cena}-${i}`} className="dz-notif">
                <span className="dz-notif-ic" aria-hidden="true">
                  💬
                </span>
                <span>
                  <b>{f.quem}</b>
                  {f.texto}
                </span>
              </div>
            ) : (
              <div key={`${cena}-${i}`} className={`dz-balao ${f.tipo}${f.tipo === "teo" && f.alerta ? " alerta" : ""}`}>
                {f.tipo === "teo" && f.ic ? (
                  <span className="dz-ic" aria-hidden="true">
                    {f.ic}
                  </span>
                ) : null}
                <span className="dz-txt">
                  <Formatado texto={f.texto} />
                </span>
              </div>
            ),
          )}
          {digitando ? (
            <div className="dz-balao teo dz-digitando" aria-label="Teo está digitando">
              <i />
              <i />
              <i />
            </div>
          ) : null}
          <div ref={fim} />
        </div>
        <div className="dz-rodape">
          {terminou ? (
            <button type="button" onClick={() => trocar((cena + 1) % CENAS.length)}>
              Ver a próxima situação →
            </button>
          ) : (
            <span>Nada sai sem o seu ok.</span>
          )}
        </div>
      </div>
    </div>
  );
}
