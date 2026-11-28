"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button } from "ui";
import { Aviso, TelaDeAcesso } from "@/componentes/TelaDeAcesso";

// Tela de consentimento do OAuth do MCP: o claude.ai (ou o Claude Code) manda a pessoa
// para cá, ela confere quem pede e autoriza. Sem sessão, entra e volta para esta mesma URL.
interface Descricao {
  valido: boolean;
  motivo?: string;
  nome?: string;
  host?: string;
  temAssistente?: boolean;
}

function Consentimento() {
  const router = useRouter();
  const consulta = useSearchParams();
  const [d, setD] = useState<Descricao | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState<"" | "autorizar" | "negar">("");

  useEffect(() => {
    const q = new URLSearchParams({ client_id: consulta.get("client_id") ?? "", redirect_uri: consulta.get("redirect_uri") ?? "" });
    fetch(`/api/teo/oauth/descrever?${q}`, { cache: "no-store" }).then(async (r) => {
      if (r.status === 401) {
        router.replace(`/entrar?volta=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      setD(await r.json());
    });
  }, [consulta, router]);

  async function decidir(decisao: "autorizar" | "negar") {
    setErro("");
    setEnviando(decisao);
    const corpo = Object.fromEntries(consulta.entries());
    const r = await fetch("/api/teo/oauth/autorizar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...corpo, decisao }),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { redirecionar?: string; erro?: string; error_description?: string } | null;
    if (!r?.ok || !j?.redirecionar) {
      setEnviando("");
      return setErro(j?.erro ?? j?.error_description ?? "Não deu certo agora. Tente de novo.");
    }
    window.location.href = j.redirecionar;
  }

  if (!d) return <p className="text-sm text-[var(--color-text-secondary)]">Conferindo o pedido…</p>;
  if (!d.valido) return <Aviso tipo="erro">{d.motivo}</Aviso>;
  if (!d.temAssistente) return <Aviso tipo="erro">Conecte o seu WhatsApp no Teo antes de ligar um agente.</Aviso>;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-[var(--color-text-primary)]">
        <strong>{d.nome}</strong> quer acessar o seu Teo: ler as suas conversas e preparar mensagens. Nada é enviado sem o seu sim
        na conversa com o agente.
      </p>
      <p className="text-caption text-[var(--color-text-secondary)]">Depois de autorizar, você volta para {d.host}.</p>
      {erro ? <Aviso tipo="erro">{erro}</Aviso> : null}
      <Button onClick={() => decidir("autorizar")} loading={enviando === "autorizar"} disabled={Boolean(enviando)}>
        Autorizar
      </Button>
      <Button variant="ghost" onClick={() => decidir("negar")} loading={enviando === "negar"} disabled={Boolean(enviando)}>
        Não autorizar
      </Button>
    </div>
  );
}

export default function ConectarAgente() {
  return (
    <TelaDeAcesso titulo="Ligar um agente ao Teo" subtitulo="Claude, Claude Code ou outro agente compatível com MCP.">
      <Suspense>
        <Consentimento />
      </Suspense>
    </TelaDeAcesso>
  );
}
