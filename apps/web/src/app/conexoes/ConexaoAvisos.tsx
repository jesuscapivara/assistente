"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle } from "ui";
import { BellRing, Pin, TriangleAlert, UserPlus } from "lucide-react";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { LadrilhoIcone, LogoMarca } from "@/componentes/marca/Logos";
import { MARCA } from "@/lib/marca";

interface Situacao {
  /** O grupo do Teo ("✨ Teo KoreOS · Nome") no WhatsApp, com um número da frota do Teo (o canal principal). */
  grupo?: { disponivel: boolean; ligado: boolean; numero: string | null; erro: string | null };
  telegram: { disponivel: boolean; ligado: boolean; bot?: string | null };
  push: { disponivel: boolean; chave?: string | null; aparelhos: number };
  whatsapp: { disponivel: boolean; ligado: boolean; numero?: string | null };
}

function chaveEmBytes(base64: string): Uint8Array {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const bruto = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bruto, (c) => c.charCodeAt(0));
}

/** Nome de cada canal como a pessoa conhece (a API devolve o nome interno). */
const NOME_DO_CANAL: Record<string, string> = { grupo: "grupo 🤖 Teo", telegram: "Telegram", push: "notificação", whatsapp: "WhatsApp" };

async function postar(caminho: string, corpo: unknown) {
  const r = await fetch(caminho, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }).catch(() => null);
  return { ok: Boolean(r?.ok), j: ((await r?.json().catch(() => null)) ?? {}) as Record<string, unknown> };
}

/**
 * Por onde os avisos do Teo chegam com notificação. O WhatsApp não notifica mensagem da
 * própria conta: sem um destes, o aviso cai mudo no chat consigo mesmo.
 */
export function ConexaoAvisos({ habilitado }: { habilitado: boolean }) {
  const [s, setS] = useState<Situacao | null>(null);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [whats, setWhats] = useState<{ link: string; texto: string; numero: string } | null>(null);
  const [ocupado, setOcupado] = useState("");
  const [ios, setIos] = useState({ aparelho: false, instalado: false });
  // Link que o Telegram devolveu: o window.open depois de um await é bloqueado no Safari/iOS.
  const [linkTelegram, setLinkTelegram] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);

  async function recarregar() {
    const r = await fetch("/api/teo/avisos", { cache: "no-store" }).catch(() => null);
    const j = r?.ok ? ((await r.json().catch(() => null)) as Situacao | null) : null;
    if (j) {
      setS(j);
      setFalhou(false);
    } else setFalhou(true);
  }
  // O Telegram liga lá no app (Iniciar): confere a cada 5 s com a aba à vista e na volta para ela.
  useEffect(() => {
    const conferir = () => {
      if (document.visibilityState === "visible") void recarregar();
    };
    const t = setInterval(conferir, 5000);
    window.addEventListener("focus", conferir);
    document.addEventListener("visibilitychange", conferir);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", conferir);
      document.removeEventListener("visibilitychange", conferir);
    };
  }, []);

  useEffect(() => {
    void recarregar();
    setIos({
      aparelho: /iphone|ipad|ipod/i.test(navigator.userAgent),
      instalado: window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true,
    });
  }, []);

  async function ligarTelegram() {
    setOcupado("telegram");
    const { ok, j } = await postar("/api/teo/avisos/ligar", { canal: "telegram" });
    setOcupado("");
    if (!ok || !j.link) return setMsg({ tipo: "erro", texto: String(j.erro ?? "Não deu certo agora.") });
    setLinkTelegram(String(j.link));
    window.open(String(j.link), "_blank");
    setMsg({ tipo: "ok", texto: "No Telegram, toque em Iniciar. Se ele não abriu sozinho, use o botão “Abrir o Telegram” abaixo." });
  }

  async function ligarPush() {
    setMsg(null);
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      return setMsg({ tipo: "erro", texto: ios.aparelho ? `No iPhone, primeiro adicione o ${MARCA.nome} à tela de início (abaixo) e abra por lá.` : "Este navegador não recebe notificações." });
    }
    if (!s?.push.chave) return setMsg({ tipo: "erro", texto: "A notificação do site não está pronta agora. Tente de novo mais tarde." });
    const chave = s.push.chave;
    setOcupado("push");
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") throw new Error("Você não permitiu as notificações. Libere nas configurações do navegador.");
      const insc = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(chave) as BufferSource });
      const { ok, j } = await postar("/api/teo/avisos/ligar", { canal: "push", inscricao: insc.toJSON(), aparelho: navigator.userAgent.slice(0, 120) });
      if (!ok) throw new Error(String(j.erro ?? "Não deu certo agora."));
      setMsg({ tipo: "ok", texto: "Pronto: este aparelho recebe os avisos." });
      await recarregar();
    } catch (err) {
      setMsg({ tipo: "erro", texto: err instanceof Error ? err.message : "Não deu certo agora." });
    } finally {
      setOcupado("");
    }
  }

  async function ligarWhatsapp() {
    setOcupado("whatsapp");
    const { ok, j } = await postar("/api/teo/avisos/ligar", { canal: "whatsapp" });
    setOcupado("");
    if (!ok || !j.link) return setMsg({ tipo: "erro", texto: String(j.erro ?? "Não deu certo agora.") });
    setWhats({ link: String(j.link), texto: String(j.texto), numero: String(j.numero) });
  }

  async function desligar(canal: string) {
    setMsg(null);
    const { ok, j } = await postar("/api/teo/avisos/desligar", { canal });
    if (!ok) setMsg({ tipo: "erro", texto: String(j.erro ?? "Não consegui desligar agora. Tente de novo.") });
    await recarregar();
  }

  async function testar() {
    setOcupado("teste");
    setMsg(null);
    const { ok, j } = await postar("/api/teo/avisos/testar", {});
    setOcupado("");
    if (!ok) return setMsg({ tipo: "erro", texto: String(j.erro ?? "Não consegui mandar o teste agora. Tente de novo em instantes.") });
    const canais = (j.canais as string[] | undefined) ?? [];
    setMsg(
      canais.length
        ? { tipo: "ok", texto: `Teste enviado por: ${canais.map((c) => NOME_DO_CANAL[c] ?? c).join(", ")}.` }
        : { tipo: "erro", texto: "O teste não chegou por nenhum canal. Confira se algum está ligado e tente de novo." },
    );
  }

  const algum = s && (s.grupo?.ligado || s.telegram.ligado || s.push.aparelhos > 0 || s.whatsapp.ligado);
  const fone = (n: string | null | undefined) => (n ? `+${n.slice(0, 2)} (${n.slice(2, 4)}) ${n.slice(4, -4)}-${n.slice(-4)}` : "");

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Avisos</CardTitle>
          <CardSubtitle>
            Por onde o {MARCA.nome} te avisa na hora: resposta que você esperava, pessoa importante, golpe, prazo. O WhatsApp não notifica mensagem
            sua para você mesmo, então ligue pelo menos um destes.
          </CardSubtitle>
        </div>
        {algum ? <Badge variant="success">Ligado</Badge> : <Badge variant="warning">Sem notificação</Badge>}
      </CardHeader>
      <CardBody>
        {!habilitado ? (
          <p className="text-sm text-[var(--color-text-secondary)]">Conecte o WhatsApp primeiro.</p>
        ) : !s ? (
          falhou ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="m-0 text-sm text-[var(--color-text-secondary)]">Não consegui carregar os avisos agora.</p>
              <Button size="sm" variant="secondary" onClick={() => void recarregar()}>
                Tentar de novo
              </Button>
            </div>
          ) : (
            <p className="text-sm text-[var(--color-text-secondary)]">Carregando…</p>
          )
        ) : (
          <div className="flex flex-col gap-3">
            {msg ? <Aviso tipo={msg.tipo}>{msg.texto}</Aviso> : null}

            {s.grupo?.disponivel ? (
              s.grupo.ligado ? (
                <div className="rounded-xl border border-[var(--state-ok)] bg-[var(--state-ok-soft)] p-3">
                  <div className="flex items-center gap-3">
                    <LogoMarca marca="whatsapp" />
                    <div className="min-w-0">
                      <p className="m-0 text-sm font-medium text-[var(--color-text-primary)]">
                        Grupo do {MARCA.nome} no seu WhatsApp <span className="text-[var(--state-ok-text)]">· ligado</span>
                      </p>
                      <p className="m-0 text-caption text-[var(--color-text-secondary)]">
                        Os avisos chegam lá, com notificação, pelo número do {MARCA.nome} {fone(s.grupo.numero)}.
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <span className="flex items-start gap-2 rounded-lg bg-[var(--color-surface)] px-3 py-2 text-caption text-[var(--color-text-secondary)]">
                      <UserPlus size={16} aria-hidden className="mt-px shrink-0 text-[var(--accent-text)]" />
                      Salve o número do {MARCA.nome} nos contatos: toque no nome dele no grupo e em “Adicionar contato”.
                    </span>
                    <span className="flex items-start gap-2 rounded-lg bg-[var(--color-surface)] px-3 py-2 text-caption text-[var(--color-text-secondary)]">
                      <Pin size={16} aria-hidden className="mt-px shrink-0 text-[var(--accent-text)]" />
                      Fixe o grupo no topo: segure o grupo na lista de conversas e toque no alfinete.
                    </span>
                  </div>
                </div>
              ) : s.grupo.erro ? (
                <div className="flex items-start gap-3 rounded-xl border border-[var(--state-warn-text)]/40 bg-[var(--state-warn-soft)] px-3 py-2.5">
                  <LadrilhoIcone icone={TriangleAlert} tom="alerta" />
                  <div className="min-w-0">
                    <p className="m-0 text-sm font-medium text-[var(--color-text-primary)]">O grupo 🤖 Teo ainda não ficou pronto</p>
                    <p className="m-0 text-caption text-[var(--color-text-secondary)]">
                      Deixe o WhatsApp conectado: o Teo tenta de novo sozinho em alguns minutos. Enquanto isso, ligue o Telegram ou a notificação
                      abaixo para não perder nenhum aviso.
                    </p>
                    <p className="m-0 mt-1 text-caption text-[var(--color-text-tertiary)]">O que aconteceu: {s.grupo.erro}</p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] px-3 py-2.5">
                  <LogoMarca marca="whatsapp" />
                  <p className="m-0 text-caption text-[var(--color-text-secondary)]">
                    <strong className="text-[var(--color-text-primary)]">Grupo do {MARCA.nome}:</strong> estamos preparando o seu. Ele aparece no seu WhatsApp
                    sozinho, com o número do {MARCA.nome} dentro, e os avisos passam a chegar lá com notificação.
                  </p>
                </div>
              )
            ) : null}

            <Linha
              visual={<LogoMarca marca="telegram" />}
              titulo={s.grupo?.disponivel ? "Telegram" : "Telegram (recomendado)"}
              descricao="Notificação na hora, e você responde e pede por lá também."
              disponivel={s.telegram.disponivel}
              ligado={s.telegram.ligado}
            >
              {s.telegram.ligado ? (
                <Button variant="ghost" size="sm" onClick={() => desligar("telegram")}>
                  Desligar
                </Button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" loading={ocupado === "telegram"} onClick={ligarTelegram}>
                    Ligar Telegram
                  </Button>
                  {linkTelegram ? (
                    <a href={linkTelegram} target="_blank" rel="noreferrer" className="text-sm font-medium underline">
                      Abrir o Telegram
                    </a>
                  ) : null}
                </div>
              )}
            </Linha>

            <Linha
              visual={<LadrilhoIcone icone={BellRing} tom="alerta" />}
              titulo="Notificação neste aparelho"
              descricao={
                s.push.aparelhos
                  ? `${s.push.aparelhos} aparelho${s.push.aparelhos > 1 ? "s" : ""} recebendo.`
                  : "Sem aplicativo: o próprio site avisa, no celular ou no computador."
              }
              disponivel={s.push.disponivel}
              ligado={s.push.aparelhos > 0}
            >
              <div className="flex gap-2">
                <Button size="sm" variant={s.push.aparelhos ? "secondary" : "primary"} loading={ocupado === "push"} onClick={ligarPush}>
                  {s.push.aparelhos ? "Ligar neste também" : "Ligar"}
                </Button>
                {s.push.aparelhos ? (
                  <Button variant="ghost" size="sm" onClick={() => desligar("push")}>
                    Desligar todos
                  </Button>
                ) : null}
              </div>
            </Linha>
            {ios.aparelho && !ios.instalado ? (
              <p className="text-caption text-[var(--color-text-secondary)]">
                No iPhone: toque em Compartilhar › Adicionar à Tela de Início, abra o {MARCA.nome} por lá e ligue a notificação.
              </p>
            ) : null}

            <Linha
              visual={<LogoMarca marca="whatsapp" />}
              titulo={`WhatsApp do ${MARCA.koreos ? "KoreOS" : MARCA.nome}`}
              descricao="Os avisos chegam de um número da plataforma, que toca como qualquer conversa."
              disponivel={s.whatsapp.disponivel}
              ligado={s.whatsapp.ligado}
            >
              {s.whatsapp.ligado ? (
                <Button variant="ghost" size="sm" onClick={() => desligar("whatsapp")}>
                  Desligar
                </Button>
              ) : (
                <Button size="sm" variant="secondary" loading={ocupado === "whatsapp"} onClick={ligarWhatsapp}>
                  Ligar
                </Button>
              )}
            </Linha>
            {whats && !s.whatsapp.ligado ? (
              <div className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm">
                Mande <strong>{whats.texto}</strong> para +{whats.numero} (vale 15 min).{" "}
                <a className="underline" href={whats.link} target="_blank" rel="noreferrer">
                  Abrir no WhatsApp
                </a>
                . Esta tela muda sozinha quando chegar.
              </div>
            ) : null}

            {algum ? (
              <div>
                <Button variant="ghost" size="sm" loading={ocupado === "teste"} onClick={testar}>
                  Mandar um aviso de teste
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function Linha(p: { visual: React.ReactNode; titulo: string; descricao: string; disponivel: boolean; ligado: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${p.ligado ? "border-[var(--state-ok)] bg-[var(--state-ok-soft)]" : "border-[var(--color-border)]"}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {p.visual}
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            {p.titulo} {p.ligado ? <span className="text-[var(--state-ok-text)]">· ligado</span> : null}
          </p>
          <p className="text-caption text-[var(--color-text-secondary)]">{p.disponivel ? p.descricao : "Em breve."}</p>
        </div>
      </div>
      {p.disponivel ? p.children : null}
    </div>
  );
}
