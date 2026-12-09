"use client";

/**
 * Horário de silêncio do número (Multi WhatsApp F3/F8; apps/api/src/janela_envio.ts): até quando o Teo
 * responde sozinho por este WhatsApp e quando os avisos dele esperam. Só estreita as 8h às 21h, que
 * valem sempre. Com dois números, cada um tem o seu (o do seletor no topo).
 */
import { useEffect, useState } from "react";
import { Moon } from "lucide-react";
import { Button } from "ui";
import { Panel, PanelBody, PanelSubtitle, PanelTitle } from "@/componentes/casca";
import { LadrilhoIcone } from "@/componentes/marca/Logos";

interface Janela {
  hora_inicio: number;
  hora_fim: number;
  dias: number[];
  texto?: string;
}

const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"];
const NOMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const HORAS_INICIO = Array.from({ length: 13 }, (_, i) => 8 + i); // 8 a 20
const HORAS_FIM = Array.from({ length: 13 }, (_, i) => 9 + i); // 9 a 21

export function HorarioDeSilencio({ doNumero }: { doNumero?: string | null }) {
  const [j, setJ] = useState<Janela | null>(null);
  const [salvo, setSalvo] = useState<Janela | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  useEffect(() => {
    void fetch("/api/teo/ajustes/silencio", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Janela>) : null))
      .then((x) => {
        if (x) (setJ(x), setSalvo(x));
      })
      .catch(() => undefined);
  }, []);

  if (!j) return null;
  const mudou = JSON.stringify([j.hora_inicio, j.hora_fim, j.dias]) !== JSON.stringify([salvo?.hora_inicio, salvo?.hora_fim, salvo?.dias]);
  const alternarDia = (d: number) =>
    setJ((x) => (x ? { ...x, dias: x.dias.includes(d) ? x.dias.filter((y) => y !== d) : [...x.dias, d].sort((a, b) => a - b) } : x));

  async function salvar() {
    if (!j) return;
    setSalvando(true);
    setMsg(null);
    const r = await fetch("/api/teo/ajustes/silencio", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hora_inicio: j.hora_inicio, hora_fim: j.hora_fim, dias: j.dias }),
    }).catch(() => null);
    const x = (await r?.json().catch(() => null)) as (Janela & { erro?: string; message?: string }) | null;
    setSalvando(false);
    if (!r?.ok || !x) return setMsg({ ok: false, t: x?.erro ?? x?.message ?? "Não deu certo agora. Tente de novo." });
    setSalvo(x);
    setJ(x);
    setMsg({ ok: true, t: `Pronto: o Teo responde sozinho e avisa ${x.texto ?? ""}.` });
  }

  const seletor = (valor: number, opcoes: number[], mudar: (n: number) => void, rotulo: string) => (
    <select
      aria-label={rotulo}
      value={valor}
      onChange={(e) => mudar(Number(e.target.value))}
      className="h-9 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-sm text-[var(--color-text-primary)]"
    >
      {opcoes.map((h) => (
        <option key={h} value={h}>
          {h}h
        </option>
      ))}
    </select>
  );

  return (
    <Panel>
      <PanelBody>
        <div className="flex items-start gap-3">
          <LadrilhoIcone icone={Moon} tom="info" tamanho="lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div>
              <PanelTitle>Horário de silêncio{doNumero ? ` · ${doNumero}` : ""}</PanelTitle>
              <PanelSubtitle>
                Fora deste horário, o Teo não responde sozinho por este número e guarda os avisos para quando o horário abrir. Antes das 8h e depois das 21h ele já não
                responde nunca.
              </PanelSubtitle>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--color-text-secondary)]">
              Das {seletor(j.hora_inicio, HORAS_INICIO, (n) => setJ({ ...j, hora_inicio: n }), "Começa às")} às{" "}
              {seletor(j.hora_fim, HORAS_FIM, (n) => setJ({ ...j, hora_fim: n }), "Termina às")}
            </div>
            <div className="flex gap-1.5" role="group" aria-label="Dias">
              {DIAS.map((d, i) => {
                const ligado = j.dias.includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={ligado}
                    aria-label={NOMES[i]}
                    title={NOMES[i]}
                    onClick={() => alternarDia(i)}
                    className={`grid h-9 w-9 place-items-center rounded-full text-sm font-medium transition-colors ${
                      ligado ? "bg-[var(--accent)] text-[var(--text-on-strong)]" : "border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
            {msg ? <p className={`m-0 text-caption ${msg.ok ? "text-[var(--state-ok-text)]" : "text-[var(--state-bad-text)]"}`}>{msg.t}</p> : null}
            <div>
              <Button type="button" size="sm" variant={mudou ? "primary" : "secondary"} loading={salvando} disabled={!mudou || j.hora_inicio >= j.hora_fim || !j.dias.length} onClick={() => void salvar()}>
                Salvar o horário
              </Button>
            </div>
          </div>
        </div>
      </PanelBody>
    </Panel>
  );
}
