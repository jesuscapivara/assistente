"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Layers } from "lucide-react";
import { cn } from "ui";
import type { Perfil, SituacaoWhatsApp } from "@/lib/tipos";
import { corDoPerfil } from "./SeloDoPerfil";

/** Cookie que a API lê em toda rota por número (apps/api/src/produto.ts, `perfilDaSessao`). */
const COOKIE = "teo.perfil";

/** Telas que sabem juntar todos os números (o "Todos"): o resto é sempre de um número só. */
const JUNTAM = ["/inicio", "/pessoas", "/atividade"];

function lerCookie(): string | null {
  const m = document.cookie.match(/(?:^|;\s*)teo\.perfil=([^;]*)/);
  return m ? decodeURIComponent(m[1]) : null;
}

function gravarCookie(valor: string) {
  document.cookie = `${COOKIE}=${encodeURIComponent(valor)}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

/**
 * Seletor de número (Multi WhatsApp F8): só aparece com dois ou mais WhatsApps ligados na conta. Cada
 * número é uma pílula na cor dele; "Todos" junta os números nas telas que sabem (Agora, Pessoas,
 * Atividade). A escolha fica no cookie `teo.perfil`, que o site repassa à API em toda leitura.
 */
export function SeletorDePerfil() {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const [perfis, setPerfis] = useState<Perfil[]>([]);
  const [escolhido, setEscolhido] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void fetch("/api/teo/assistente", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<SituacaoWhatsApp>) : null))
      .then((s) => {
        if (!vivo || !s?.perfis) return;
        setPerfis(s.perfis.filter((p) => p.estado === "conectado" || p.estado === "pareando"));
        setEscolhido(lerCookie() ?? s.perfil ?? null);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  if (perfis.length < 2) return null;
  const juntaAqui = JUNTAM.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const principal = perfis.find((p) => p.principal) ?? perfis[0];
  // "Todos" numa tela que não junta vale o principal (a API faz o mesmo).
  const atual = escolhido === "todos" ? (juntaAqui ? "todos" : principal.id) : (perfis.find((p) => p.id === escolhido)?.id ?? principal.id);

  function escolher(valor: string) {
    gravarCookie(valor);
    setEscolhido(valor);
    router.refresh();
  }

  return (
    <div role="radiogroup" aria-label="De qual WhatsApp" className="flex items-center gap-0.5 rounded-full bg-[var(--surface-sunken)] p-0.5">
      {juntaAqui ? (
        <button
          type="button"
          role="radio"
          aria-checked={atual === "todos"}
          onClick={() => escolher("todos")}
          className={cn(
            "flex h-8 items-center gap-1.5 rounded-full px-2.5 text-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
            atual === "todos" ? "bg-[var(--surface-raised)] text-[var(--text-strong)] shadow-(--shadow-chip)" : "text-[var(--text-muted)] hover:text-[var(--text-strong)]",
          )}
        >
          <Layers size={14} aria-hidden />
          <span className="max-sm:sr-only">Todos</span>
        </button>
      ) : null}
      {perfis.map((p) => {
        const c = corDoPerfil(p.cor);
        const ativo = atual === p.id;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={ativo}
            title={`WhatsApp ${p.nome}${p.numero ? ` (final ${p.numero.slice(-4)})` : ""}`}
            onClick={() => escolher(p.id)}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-full pr-2.5 pl-1 text-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
              ativo ? "bg-[var(--surface-raised)] text-[var(--text-strong)] shadow-(--shadow-chip)" : "text-[var(--text-muted)] hover:text-[var(--text-strong)]",
              "max-sm:pr-1",
            )}
          >
            <span
              className="grid h-6 w-6 place-items-center rounded-full text-[11px] leading-none font-semibold text-white transition-opacity"
              // Apagado fica em cinza: o verde-limão do principal parecia escolhido só com opacidade.
              style={{ background: c, opacity: ativo ? 1 : 0.5, filter: ativo ? undefined : "grayscale(1)" }}
              aria-hidden
            >
              {p.letra}
            </span>
            <span className="max-sm:sr-only">{p.nome}</span>
          </button>
        );
      })}
    </div>
  );
}
