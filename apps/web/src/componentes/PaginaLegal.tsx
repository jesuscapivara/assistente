import Link from "next/link";

/** Moldura das páginas públicas de texto (privacidade e termos). */
export function PaginaLegal({ titulo, atualizado, children }: { titulo: string; atualizado: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/" className="text-caption uppercase tracking-[.08em] text-[var(--color-text-secondary)]">
        KoreOS Teo
      </Link>
      <h1 className="mt-6 text-2xl font-semibold text-[var(--color-text-primary)]">{titulo}</h1>
      <p className="mt-1 mb-6 text-sm text-[var(--color-text-secondary)]">Atualizado em {atualizado}.</p>
      <div className="flex flex-col gap-4 text-[15px] leading-relaxed text-[var(--color-text-primary)] [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </main>
  );
}
