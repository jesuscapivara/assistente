"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardSubtitle, CardTitle, Input } from "ui";
import { Aviso } from "@/componentes/TelaDeAcesso";
import { LogoMarca } from "@/componentes/marca/Logos";
import type { Perfil, SituacaoWhatsApp } from "@/lib/tipos";
import { SeloDoPerfil } from "@/componentes/perfis/SeloDoPerfil";

/**
 * Quanto o código vale. A sessão de pareamento da Evolution dura 2 min (o 1º QR interno, 60 s, mais
 * quatro de 20 s, e o 5º encerra a sessão): o código morria antes de a pessoa achar a tela no celular
 * (14/12/2026). A tela conta o tempo e troca o código sozinha um pouco antes de vencer.
 */
const VALIDADE_S = 105;
const RENOVACOES = 4;

/** 12345678 → 1234-5678, como o WhatsApp mostra. */
function formatarCodigo(c: string) {
  const s = c.replace(/[^0-9A-Z]/gi, "").toUpperCase();
  return s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4)}` : c;
}

async function postar(caminho: string, corpo: unknown = {}) {
  const r = await fetch(caminho, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as (SituacaoWhatsApp & { erro?: string }) | null;
  return { ok: Boolean(r?.ok && j), j };
}

/**
 * O cartão de um número. `perfil` (Multi WhatsApp F8): com mais de um número na conta, cada cartão
 * é de um deles; o pedido leva o id, e a API confere que é desta conta. Sem ele, o principal.
 */
export function ConexaoWhatsApp({ inicial, perfil, multi = false }: { inicial: SituacaoWhatsApp; perfil?: Perfil; multi?: boolean }) {
  const doPerfil = perfil ? { perfil: perfil.id } : {};
  const nome = multi && perfil ? ` ${perfil.nome}` : "";
  const selo = multi && perfil ? <SeloDoPerfil letra={perfil.letra} nome={perfil.nome} cor={perfil.cor} /> : null;
  const [s, setS] = useState<SituacaoWhatsApp>(inicial);
  const [modo, setModo] = useState<"codigo" | "qr">("codigo");
  const [numero, setNumero] = useState(inicial.numero ? inicial.numero.replace(/^55/, "") : "");
  const [codigo, setCodigo] = useState("");
  const [qr, setQr] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  // O código vence em poucos minutos e a tela não dizia: a pessoa ficava olhando "Esperando".
  const [demorou, setDemorou] = useState(false);
  const [restante, setRestante] = useState(VALIDADE_S);
  const [renovacoes, setRenovacoes] = useState(0);
  const [falhas, setFalhas] = useState(0);
  const temQr = Boolean(qr);

  // A página trouxe o estado novo (`AtualizarSozinho`): conectou ou caiu em outro lugar. Só a
  // virada de/para conectado vale, para não apagar o código que está na tela durante o pareamento.
  useEffect(() => {
    setS((atual) => ((inicial.estado === "conectado") !== (atual.estado === "conectado") ? inicial : atual));
  }, [inicial]);

  // Pareando: confere a cada 4 s se o celular confirmou; no QR, busca a imagem a cada 3 s. A Evolution
  // troca o QR a cada 20 s e abre sessão nova a cada 2 min: buscando de 20 em 20 s, a tela mostrava um QR
  // já morto e o celular dava erro de conexão ao ler (Thais, 17/12/2026).
  useEffect(() => {
    if (s.estado !== "pareando") return;
    const status = setInterval(async () => {
      const r = await fetch(`/api/teo/assistente${doPerfil.perfil ? `?perfil=${doPerfil.perfil}` : ""}`, { cache: "no-store" }).catch(() => null);
      if (r?.ok) {
        const n = (await r.json()) as SituacaoWhatsApp;
        if (n.estado !== "pareando") setS(n);
      }
    }, 4000);
    const renovar =
      modo === "qr" && temQr
        ? setInterval(async () => {
            const { ok, j } = await postar("/api/teo/assistente/qr", { numero: "", ...doPerfil });
            if (ok && j?.qr) setQr(j.qr);
          }, 3000)
        : null;
    return () => {
      clearInterval(status);
      if (renovar) clearInterval(renovar);
    };
  }, [s.estado, modo, temQr]);

  // Contagem do código: chegando a zero, pede outro sozinho (até RENOVACOES vezes); depois, o botão.
  useEffect(() => {
    setDemorou(false);
    if (!codigo) return;
    setRestante(VALIDADE_S);
    const t = setInterval(() => setRestante((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, [codigo]);
  useEffect(() => {
    if (!codigo || restante > 0 || enviando) return;
    if (renovacoes < RENOVACOES) void parear(undefined, true);
    else setDemorou(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restante]);

  async function parear(e?: React.FormEvent, renovacao = false) {
    e?.preventDefault();
    setRenovacoes((r) => (renovacao ? r + 1 : 0));
    setErro("");
    setEnviando(true);
    // No QR o número não vai: o login diz qual WhatsApp conectou.
    const { ok, j } = await postar(modo === "qr" ? "/api/teo/assistente/qr" : "/api/teo/assistente/conectar", { numero: modo === "qr" ? "" : numero, ...doPerfil });
    setEnviando(false);
    if (!ok || !j) {
      // Falhou ao trocar o código vencido: volta ao formulário, com o erro à vista.
      if (renovacao) {
        setCodigo("");
        setQr("");
      }
      const n = falhas + 1;
      setFalhas(n);
      const dica = n >= 2 && modo === "codigo" ? " Se continuar, tente pelo QR code (aba ao lado)." : "";
      return setErro((j?.erro ?? "Não deu certo agora. Tente de novo em instantes.") + dica);
    }
    setFalhas(0);
    setCodigo(j.codigo ?? "");
    setQr(j.qr ?? "");
    setS(j);
  }

  async function desconectar() {
    setEnviando(true);
    const { ok, j } = await postar("/api/teo/assistente/desconectar", doPerfil);
    setEnviando(false);
    setConfirmarSaida(false);
    if (ok && j) setS(j);
    else if (j?.erro) setErro(j.erro);
  }

  if (s.estado === "conectado") {
    return (
      <Card>
        <CardHeader>
          <div className="flex min-w-0 items-start gap-3">
            <LogoMarca marca="whatsapp" tamanho="lg" />
            <div className="min-w-0">
            <CardTitle>WhatsApp{nome} conectado</CardTitle>
            <CardSubtitle>
              Número terminado em {s.numero?.slice(-4)}. O Teo lê as suas conversas e guarda a memória de cada pessoa.
            </CardSubtitle>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <Badge variant="success">Ligado</Badge>
            {selo}
          </div>
        </CardHeader>
        <CardBody>
          {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
          {confirmarSaida ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-[var(--color-text-primary)]">
                O Teo para de ler e responder. A memória fica guardada: conectando o mesmo número de novo, ele continua de onde parou.
              </p>
              <div className="flex gap-2">
                <Button variant="danger" size="sm" loading={enviando} onClick={desconectar}>
                  Desconectar
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmarSaida(false)}>
                  Cancelar
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setConfirmarSaida(true)}>
              Desconectar o WhatsApp
            </Button>
          )}
        </CardBody>
      </Card>
    );
  }

  if (s.estado === "pareando" && (codigo || qr)) {
    return (
      <Card>
        <CardHeader>
          <div>
            <CardTitle>{qr ? "Leia o QR code no celular" : "Digite o código no celular"}</CardTitle>
            <CardSubtitle>
              {qr
                ? "No WhatsApp: Configurações › Aparelhos conectados › Conectar aparelho, e aponte a câmera."
                : "No WhatsApp: Configurações › Aparelhos conectados › Conectar aparelho › Conectar com número de telefone."}
            </CardSubtitle>
          </div>
          <Badge>Esperando</Badge>
        </CardHeader>
        <CardBody>
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="QR code para conectar o WhatsApp" className="mx-auto h-64 w-64 rounded-lg bg-white p-2" />
          ) : (
            <>
              {renovacoes > 0 ? (
                <p className="mb-2 text-center text-sm font-medium text-[var(--color-text-primary)]">🔄 O código anterior venceu. Use este, novo:</p>
              ) : null}
              <p className="text-center font-[family-name:var(--font-data)] text-3xl tracking-[.2em] text-[var(--color-text-primary)]">{formatarCodigo(codigo)}</p>
              <p className="mt-1 text-center text-xs text-[var(--color-text-tertiary)]">
                {restante > 0
                  ? `Vale por mais ${Math.floor(restante / 60)}:${String(restante % 60).padStart(2, "0")}. Se vencer, outro aparece aqui sozinho.`
                  : "Gerando outro código…"}
              </p>
            </>
          )}
          <p className="mt-3 text-center text-sm text-[var(--color-text-secondary)]">Esta tela atualiza sozinha quando o celular confirmar.</p>
          {demorou && !qr ? (
            <div className="mt-3 flex flex-col items-center gap-2 text-center text-sm text-[var(--color-text-secondary)]">
              <p className="m-0">Ainda não conectou? Deixe o celular na tela “Conectar com número de telefone” e gere um código novo.</p>
              <Button variant="secondary" size="sm" loading={enviando} onClick={() => void parear()}>
                Gerar outro código
              </Button>
            </div>
          ) : null}
          <div className="mt-3 flex justify-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setCodigo("");
                setQr("");
              }}
            >
              Voltar
            </Button>
          </div>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex min-w-0 items-start gap-3">
          <LogoMarca marca="whatsapp" tamanho="lg" />
          <div className="min-w-0">
          <CardTitle>{s.estado === "parado" ? `WhatsApp${nome} desconectado` : nome ? `Conectar o WhatsApp${nome}` : "Conectar o seu WhatsApp"}</CardTitle>
          <CardSubtitle>
            O Teo entra como mais um aparelho conectado, como o WhatsApp Web. A conexão não é oficial do WhatsApp: o Teo lê, envia pouco
            e só com o seu sim, e nunca faz disparo em massa, para não pôr o seu número em risco.
          </CardSubtitle>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {s.estado === "parado" ? <Badge>Desligado</Badge> : null}
          {selo}
        </div>
      </CardHeader>
      <CardBody>
        {!s.whatsappPronto ? (
          <Aviso tipo="erro">O Teo ainda está se preparando para conectar o WhatsApp. Volte em alguns minutos e tente de novo.</Aviso>
        ) : (
          <form onSubmit={parear} className="flex flex-col gap-3" noValidate>
            <div className="flex gap-1 rounded-lg bg-[var(--color-surface-hover)] p-1 text-sm">
              {(["codigo", "qr"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModo(m)}
                  className={`flex-1 rounded-md px-3 py-1.5 ${modo === m ? "bg-[var(--color-surface)] font-medium text-[var(--color-text-primary)] shadow-sm" : "text-[var(--color-text-secondary)]"}`}
                >
                  {m === "codigo" ? "Código no celular" : "QR code"}
                </button>
              ))}
            </div>
            {modo === "codigo" ? (
            <Input
              label={nome ? `Número do WhatsApp${nome}` : "Seu número de WhatsApp"}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(51) 99999-0000"
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              helperText="O WhatsApp pede o número para gerar o código."
              fullWidth
            />
            ) : (
              <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                Sem digitar número: o Teo descobre qual WhatsApp conectou assim que você ler o QR com o celular. Leia no app do número que
                quer ligar (se tiver WhatsApp e WhatsApp Business no mesmo celular, abra o certo).
              </p>
            )}
            {modo === "codigo" ? (
              <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                <strong>Antes de gerar:</strong> no celular, abra o WhatsApp › Configurações › Aparelhos conectados › Conectar aparelho ›{" "}
                <strong>Conectar com número de telefone</strong>. Com essa tela aberta, gere o código e digite logo: ele vale menos de 2
                minutos.
              </p>
            ) : null}
            {s.estado === "pareando" && !erro ? (
              <p className="m-0 text-sm text-[var(--color-text-secondary)]">
                Você começou a conectar e ainda não terminou. Gere o código de novo e digite no celular.
              </p>
            ) : null}
            {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
            <Button type="submit" loading={enviando} disabled={modo === "codigo" && !numero}>
              {modo === "qr" ? "Mostrar o QR code" : "Gerar o código"}
            </Button>
          </form>
        )}
      </CardBody>
    </Card>
  );
}
