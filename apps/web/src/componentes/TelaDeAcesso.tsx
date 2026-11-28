import { Card, CardBody } from "ui";

/** Moldura das telas de entrar, cadastro e senha: o nome do produto e um cartão no centro. */
export function TelaDeAcesso({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh grid place-items-center p-6">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center text-caption uppercase tracking-[.08em] text-[var(--color-text-secondary)]">KoreOS Teo</p>
        <Card>
          <CardBody>
            <h1 className="text-xl font-semibold text-[var(--color-text-primary)]">{titulo}</h1>
            {subtitulo ? <p className="mt-1 mb-5 text-sm text-[var(--color-text-secondary)]">{subtitulo}</p> : <div className="mb-5" />}
            {children}
          </CardBody>
        </Card>
      </div>
    </main>
  );
}

/** Caixa de erro ou de aviso dentro do formulário. */
export function Aviso({ tipo, children }: { tipo: "erro" | "ok"; children: React.ReactNode }) {
  const cor = tipo === "erro" ? "var(--color-danger)" : "var(--color-success)";
  return (
    <p role={tipo === "erro" ? "alert" : "status"} className="rounded-lg px-3 py-2 text-sm" style={{ color: cor, background: `color-mix(in srgb, ${cor} 10%, transparent)` }}>
      {children}
    </p>
  );
}
