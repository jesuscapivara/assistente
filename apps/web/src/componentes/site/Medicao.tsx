"use client";

/**
 * Medição do site (lib/medicao.ts): conta a visita e o clique para criar a conta no nosso servidor e,
 * se a API tiver os ids do GA4 ou do pixel da Meta, pergunta antes de carregar qualquer um deles
 * (política de privacidade, seção 12). Sem os ids, o aviso nem aparece.
 */
import { useEffect, useState } from "react";
import { CHAVE_CONSENTIMENTO, medir } from "@/lib/medicao";

type Ids = { ga: string | null; pixel: string | null };
type Janela = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; callMethod?: (...a: unknown[]) => void; loaded?: boolean; version?: string; push?: unknown } ; _fbq?: unknown };

function script(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

function carregarTerceiros(ids: Ids) {
  const w = window as Janela;
  if (ids.ga && !w.gtag) {
    w.dataLayer = w.dataLayer ?? [];
    // O gtag do Google: a fila é o dataLayer, e o script real lê o que já estiver nela.
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
    w.gtag("js", new Date());
    w.gtag("config", ids.ga, { anonymize_ip: true });
    script(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids.ga)}`);
  }
  if (ids.pixel && !w.fbq) {
    // A fila do pixel da Meta (o mesmo trecho que a Meta manda colar), antes do script chegar.
    const fbq = function (...a: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...a);
      else fbq.queue!.push(a);
    } as NonNullable<Janela["fbq"]>;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    w.fbq = fbq;
    w._fbq = fbq;
    fbq("init", ids.pixel);
    fbq("track", "PageView");
    script("https://connect.facebook.net/en_US/fbevents.js");
  }
}

export function Medicao({ contarVisita = true }: { contarVisita?: boolean }) {
  const [ids, setIds] = useState<Ids | null>(null);
  const [perguntar, setPerguntar] = useState(false);

  useEffect(() => {
    if (contarVisita) medir("visita");
    // Clique em qualquer link para criar a conta conta como intenção (o "cta" do funil).
    const aoClicar = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]");
      if (a && new URL((a as HTMLAnchorElement).href, window.location.href).pathname === "/cadastro") medir("cta");
    };
    document.addEventListener("click", aoClicar);
    let vivo = true;
    fetch("/api/teo/medicao/config")
      .then((r) => (r.ok ? (r.json() as Promise<Ids>) : null))
      .then((i) => {
        if (!vivo || !i || (!i.ga && !i.pixel)) return;
        setIds(i);
        let escolha: string | null = null;
        try {
          escolha = localStorage.getItem(CHAVE_CONSENTIMENTO);
        } catch {
          /* sem armazenamento: pergunta de novo, e sem aceite nada carrega */
        }
        if (escolha === "sim") carregarTerceiros(i);
        else if (escolha !== "nao") setPerguntar(true);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
      document.removeEventListener("click", aoClicar);
    };
  }, [contarVisita]);

  function escolher(sim: boolean) {
    try {
      localStorage.setItem(CHAVE_CONSENTIMENTO, sim ? "sim" : "nao");
    } catch {
      /* vale só nesta visita */
    }
    setPerguntar(false);
    if (sim && ids) carregarTerceiros(ids);
  }

  if (!perguntar) return null;
  return (
    <div
      role="dialog"
      aria-label="Cookies de medição"
      style={{
        position: "fixed",
        left: 16,
        right: 16,
        bottom: 16,
        zIndex: 60,
        maxWidth: 560,
        margin: "0 auto",
        padding: "16px 18px",
        borderRadius: 16,
        background: "#0B0B0B",
        color: "#FFFFFF",
        boxShadow: "0 10px 30px rgba(0,0,0,.25)",
        display: "flex",
        flexWrap: "wrap",
        gap: 12,
        alignItems: "center",
        fontSize: 14,
        lineHeight: 1.45,
      }}
    >
      <p style={{ margin: 0, flex: "1 1 260px" }}>
        🍪 Podemos usar cookies do Google e da Meta para medir os nossos anúncios? Sem o seu sim, nada deles carrega.{" "}
        <a href="/privacidade" style={{ color: "#C1D332" }}>
          Saiba mais
        </a>
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" onClick={() => escolher(false)} style={botao(false)}>
          Não
        </button>
        <button type="button" onClick={() => escolher(true)} style={botao(true)}>
          Pode usar
        </button>
      </div>
    </div>
  );
}

function botao(principal: boolean): React.CSSProperties {
  return {
    minHeight: 40,
    padding: "9px 16px",
    borderRadius: 999,
    font: "600 14px/1 inherit",
    cursor: "pointer",
    border: `1.5px solid ${principal ? "#C1D332" : "#FFFFFF"}`,
    background: principal ? "#C1D332" : "transparent",
    color: principal ? "#0B0B0B" : "#FFFFFF",
  };
}

/** Para a política de privacidade: apaga a escolha e o aviso volta na próxima página do site. */
export function MudarEscolhaDeCookies() {
  const [feito, setFeito] = useState(false);
  return (
    <button
      type="button"
      className="underline"
      onClick={() => {
        try {
          localStorage.removeItem(CHAVE_CONSENTIMENTO);
        } catch {
          /* nada guardado */
        }
        setFeito(true);
      }}
    >
      {feito ? "Pronto: o aviso aparece de novo na próxima página." : "Mudar a minha escolha de cookies"}
    </button>
  );
}
