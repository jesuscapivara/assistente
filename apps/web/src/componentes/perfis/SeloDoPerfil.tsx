import { cn } from "ui";

/** A cor do número (perfil-1 a perfil-5); token desconhecido cai na cor do principal. */
export function corDoPerfil(cor: string | undefined | null): string {
  return /^perfil-[1-5]$/.test(cor ?? "") ? `var(--${cor})` : "var(--perfil-1)";
}

/**
 * Selo do número de WhatsApp (Multi WhatsApp F8): a letra num círculo na cor do perfil e, se couber,
 * o nome. Aparece nos itens do modo "Todos" e nos cartões dos números, para a pessoa nunca confundir
 * de qual WhatsApp é cada coisa.
 */
export function SeloDoPerfil({
  letra,
  nome,
  cor,
  soLetra = false,
  className,
}: {
  letra?: string | null;
  nome?: string | null;
  cor?: string | null;
  soLetra?: boolean;
  className?: string;
}) {
  if (!letra) return null;
  const c = corDoPerfil(cor);
  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full py-0.5 pr-2 pl-0.5 text-caption font-medium", soLetra && "pr-0.5", className)}
      style={{ background: `color-mix(in srgb, ${c} 14%, transparent)`, color: c }}
      title={nome ? `WhatsApp ${nome}` : undefined}
    >
      <span className="grid h-5 w-5 place-items-center rounded-full text-[11px] leading-none font-semibold text-white" style={{ background: c }} aria-hidden>
        {letra}
      </span>
      {soLetra ? <span className="sr-only">WhatsApp {nome}</span> : nome}
    </span>
  );
}
