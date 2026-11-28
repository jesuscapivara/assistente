import { Alert } from "ui";
import { LadoDaMarca } from "./entrada/LadoDaMarca";
import { SempreClaro } from "./entrada/SempreClaro";

/**
 * Moldura das telas de entrar, cadastro, senha e ligar agente. Copiada de
 * ro7/vm/frontend/src/components/entrada/TelaDeEntrada.tsx: a marca à esquerda e o
 * formulário à direita (480px); abaixo de `lg` empilha, marca em cima.
 */
export function TelaDeAcesso({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[var(--surface-raised)] text-[var(--text-strong)] lg:grid lg:grid-cols-[minmax(0,1fr)_480px]">
      <SempreClaro />
      <LadoDaMarca />
      <main className="flex justify-center border-t border-[var(--line-subtle)] px-5 py-8 lg:items-center lg:border-l lg:border-t-0 lg:px-14">
        <div data-entrada-form className="flex w-full max-w-[380px] flex-col gap-5">
          <header className="flex flex-col gap-1.5">
            <h1 className="m-0 font-[family-name:var(--font-display)] text-[24px] font-medium leading-tight tracking-[-0.01em] text-[var(--text-strong)]">
              {titulo}
            </h1>
            {subtitulo ? <p className="m-0 text-[14px] text-[var(--text-muted)]">{subtitulo}</p> : null}
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}

/**
 * Caixa de erro ou de aviso, usada nas telas de acesso e nas logadas. Mantida com a
 * mesma API de antes; por dentro é o `Alert` do Kore.
 */
export function Aviso({ tipo, children }: { tipo: "erro" | "ok"; children: React.ReactNode }) {
  return (
    <Alert variant={tipo === "erro" ? "error" : "success"} role={tipo === "erro" ? "alert" : "status"}>
      {children}
    </Alert>
  );
}
