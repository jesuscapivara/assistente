"use client";
/**
 * Inscrições na OAB (apps/api/src/publicacoes.ts): com elas o Teo olha o DJEN nos dias úteis, em
 * todos os tribunais, e avisa no grupo o que saiu. Só aparece no perfil Advocacia (a API diz
 * `disponivel`). Não calcula prazo: só avisa.
 */
import { useState } from "react";
import { BellRing, Landmark, MapPinned, Plus, Scale, X } from "lucide-react";
import { Button, Input } from "ui";
import { Panel, PanelBody, PanelSubtitle, PanelTitle } from "@/componentes/casca/Panel";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { LadrilhoIcone } from "@/componentes/marca/Logos";
import { MARCA } from "@/lib/marca";

export interface DadosOab {
  disponivel: boolean;
  oabs: string[];
}

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

export function OabDjen({ inicial }: { inicial: DadosOab }) {
  const [oabs, setOabs] = useState(inicial.oabs);
  const [uf, setUf] = useState("PE");
  const [numero, setNumero] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  if (!inicial.disponivel) return null;

  async function gravar(lista: string[], ok: string) {
    setOcupado(true);
    setMsg(null);
    const r = await fetch("/api/teo/oab", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ oabs: lista }),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { erro?: string; oabs?: string[] } | null;
    setOcupado(false);
    if (!r?.ok || !j?.oabs) return setMsg({ tipo: "erro", texto: j?.erro ?? "Não deu certo agora. Tente de novo." });
    setOabs(j.oabs);
    setMsg({ tipo: "ok", texto: ok });
  }

  function adicionar(e: React.FormEvent) {
    e.preventDefault();
    const n = numero.replace(/\D/g, "");
    if (!n || ocupado) return;
    setNumero("");
    void gravar([...oabs, `${uf}:${n}`], `Pronto: na próxima varredura eu começo a acompanhar a OAB/${uf} ${n} e mando um resumo no grupo.`);
  }

  return (
    <Panel className="lg:col-span-2">
      <PanelBody>
        <div className="flex items-start gap-3">
          <LadrilhoIcone icone={Scale} tom="info" tamanho="lg" />
          <div className="min-w-0 flex-1">
            <PanelTitle>Publicações do DJEN</PanelTitle>
            <PanelSubtitle>
              Pela sua OAB, o {MARCA.nome} olha o Diário de Justiça Eletrônico Nacional e avisa no grupo o que saiu, inclusive fora do seu estado.
            </PanelSubtitle>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="flex items-start gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2.5">
                <LadrilhoIcone icone={BellRing} tom="ok" tamanho="sm" />
                <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                  <strong className="text-[var(--color-text-primary)]">8h, 13h e 18h</strong> nos dias úteis, só o que for novo.
                </p>
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2.5">
                <LadrilhoIcone icone={MapPinned} tom="alerta" tamanho="sm" />
                <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                  <strong className="text-[var(--color-text-primary)]">Todos os tribunais</strong>: TJ de outro estado, TRF e TRT, com 📍 no que é de fora.
                </p>
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2.5">
                <LadrilhoIcone icone={Landmark} tom="neutro" tamanho="sm" />
                <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                  <strong className="text-[var(--color-text-primary)]">Não calcula prazo</strong>: confira no PJe; o controle oficial é seu.
                </p>
              </div>
            </div>

            {oabs.length ? (
              <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
                {oabs.map((o) => (
                  <li key={o} className="flex items-center gap-2 rounded-full border border-[var(--color-primary)] bg-[var(--accent-soft)] py-1 pl-3 pr-1 text-sm">
                    <span className="font-[family-name:var(--font-data)]">OAB/{o.replace(":", " ")}</span>
                    <button
                      type="button"
                      aria-label={`Tirar a OAB/${o.replace(":", " ")}`}
                      disabled={ocupado}
                      onClick={() => void gravar(oabs.filter((x) => x !== o), "Inscrição tirada.")}
                      className="grid size-6 place-items-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]"
                    >
                      <X aria-hidden className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            {oabs.length < 5 ? (
              <form className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={adicionar}>
                <label className="flex flex-col gap-1 text-sm text-[var(--color-text-secondary)]">
                  UF
                  <select
                    value={uf}
                    onChange={(e) => setUf(e.target.value)}
                    className="h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-[var(--color-text-primary)]"
                  >
                    {UFS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="min-w-0 flex-1">
                  <Input
                    label="Número da inscrição"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="33226"
                    value={numero}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNumero(e.target.value)}
                    helperText={oabs.length ? "Tem inscrição suplementar? Acrescente aqui." : "A principal e, se tiver, as suplementares."}
                    fullWidth
                  />
                </div>
                <Button type="submit" variant="primary" size="sm" loading={ocupado} disabled={!numero.replace(/\D/g, "")}>
                  <Plus aria-hidden className="size-4" />
                  Acompanhar
                </Button>
              </form>
            ) : null}
            {msg ? (
              <div className="mt-2">
                <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>
              </div>
            ) : null}
          </div>
        </div>
      </PanelBody>
    </Panel>
  );
}
