"use client";

/**
 * Raio-X do WhatsApp em cards (apps/api/src/raio_x.ts, sem IA): quantos ficaram sem resposta, o que
 * a pessoa prometeu, quem esfriou e o volume do mês. É o "uau" logo depois do estudo das conversas;
 * o mesmo Raio-X vai para o grupo do Teo, com letras para agir ("responde A").
 */
import { useEffect, useState } from "react";
import { Hourglass, Handshake, MessagesSquare, Snowflake, type LucideIcon } from "lucide-react";
import { LadrilhoIcone } from "@/componentes/marca/Logos";

interface Raio {
  mensagens_30d: number;
  conversas_30d: number;
  sem_resposta: { jid: string; nome: string; dias: number; ultima: string; letra: string }[];
  sem_resposta_total: number;
  promessas: { jid: string; nome: string; texto: string }[];
  esfriaram: { jid: string; nome: string; dias: number }[];
}

const quando = (d: number) => (d === 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`);

function Bloco({ Icone, tom, titulo, numero, children }: { Icone: LucideIcon; tom: "alerta" | "info" | "acento" | "ok"; titulo: string; numero: string | number; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
      <div className="flex items-center gap-2.5">
        <LadrilhoIcone icone={Icone} tom={tom} tamanho="sm" />
        <div className="min-w-0">
          <p className="m-0 text-2xl font-light leading-none tracking-tight text-[var(--color-text-primary)]">{numero}</p>
          <p className="m-0 text-caption text-[var(--color-text-secondary)]">{titulo}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

export function RaioX() {
  const [r, setR] = useState<Raio | null>(null);
  useEffect(() => {
    void (async () => {
      const x = await fetch("/api/teo/app/raio-x", { cache: "no-store" }).catch(() => null);
      if (x?.ok) setR((await x.json()) as Raio);
    })();
  }, []);
  if (!r) return null;

  const lista = (itens: { chave: string; texto: React.ReactNode }[]) =>
    itens.length ? (
      <ul className="m-0 list-none space-y-1 p-0">
        {itens.map((i) => (
          <li key={i.chave} className="truncate text-caption text-[var(--color-text-secondary)]">
            {i.texto}
          </li>
        ))}
      </ul>
    ) : null;

  return (
    <section className="flex flex-col gap-3">
      <p className="m-0 text-sm text-[var(--color-text-secondary)]">
        <strong className="text-[var(--color-text-primary)]">🔎 Raio-X do seu WhatsApp.</strong> O que o Teo já achou. Também mandei no seu grupo do Teo: responda lá com{" "}
        <em>responde A</em> ou <em>resolvi A</em>.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Bloco Icone={Hourglass} tom="alerta" titulo="sem resposta sua" numero={r.sem_resposta_total}>
          {lista(r.sem_resposta.slice(0, 3).map((x) => ({ chave: x.jid, texto: <><strong>{x.letra}.</strong> {x.nome} · {quando(x.dias)}</> })))}
        </Bloco>
        <Bloco Icone={Handshake} tom="info" titulo="coisas que você prometeu" numero={r.promessas.length}>
          {lista(r.promessas.slice(0, 3).map((p) => ({ chave: p.jid, texto: <>{p.nome}: “{p.texto}”</> })))}
        </Bloco>
        <Bloco Icone={Snowflake} tom="acento" titulo="conversas que esfriaram" numero={r.esfriaram.length}>
          {lista(r.esfriaram.slice(0, 3).map((e) => ({ chave: e.jid, texto: <>{e.nome} · {e.dias} dias</> })))}
        </Bloco>
        <Bloco Icone={MessagesSquare} tom="ok" titulo={`mensagens em ${r.conversas_30d} conversas, no mês`} numero={r.mensagens_30d.toLocaleString("pt-BR")} />
      </div>
    </section>
  );
}
