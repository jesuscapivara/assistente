import Image from "next/image";
import { cn } from "ui";
import { MARCA } from "@/lib/marca";

/*
 * Copiado de ro7/vm/frontend/src/components/KoreBrandLogo.tsx. Lá a variante sai do
 * `DarkModeContext`; aqui o tema é só o `data-theme` do <html>, posto pelo script de
 * antes da pintura. As duas variantes vão no HTML e o CSS mostra uma (`dark:` lê o
 * `data-theme`, em tokens.css): ler o atributo no JavaScript desenharia a do claro no
 * servidor e trocaria na hidratação, piscando no tema escuro.
 */

/** Variante escura da marca, para fundos claros. */
export const KORE_LOGO_ON_LIGHT_BG = "/logos/kore-logo-on-light.svg";
/** Variante clara da marca, para fundos escuros. */
export const KORE_LOGO_ON_DARK_BG = "/logos/kore-logo-on-dark.svg";
/** Só o símbolo (a fatia), em oliva, para caixas quadradas como o selo do menu. */
export const KORE_SIMBOLO = "/logos/kore-simbolo.svg";

const SIZE_CLASSES = {
  sm: "h-7 w-auto",
  md: "h-10 w-auto",
  lg: "h-16 w-auto",
  hero: "h-20 w-auto",
} as const;

/** Tamanho da palavra "Teo" ao lado do logo, na mesma altura visual. */
const PALAVRA = {
  sm: "text-[22px]",
  md: "text-[30px]",
  lg: "text-[46px]",
  hero: "text-[58px]",
} as const;

type KoreBrandLogoProps = {
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
  priority?: boolean;
  /** Mostra "Teo" ao lado do logo do KoreOS (padrão). */
  comTeo?: boolean;
};

export function KoreBrandLogo({ size = "lg", className, priority = false, comTeo = true }: KoreBrandLogoProps) {
  const classe = cn("object-contain", SIZE_CLASSES[size]);
  // Outra marca (NEXT_PUBLIC_MARCA_ID com desenhos em public/marcas/<id>): o logo dela já traz o nome.
  if (MARCA.propria) {
    return (
      <span className={cn("inline-flex items-center", className)}>
        <Image src={MARCA.logoClaro} alt={MARCA.nomeCompleto} width={320} height={96} className={cn(classe, "dark:hidden")} priority={priority} />
        <Image src={MARCA.logoEscuro} alt={MARCA.nomeCompleto} width={320} height={96} className={cn(classe, "hidden dark:block")} priority={priority} />
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Image src={KORE_LOGO_ON_LIGHT_BG} alt="KoreOS" width={320} height={96} className={cn(classe, "dark:hidden")} priority={priority} />
      <Image src={KORE_LOGO_ON_DARK_BG} alt="KoreOS" width={320} height={96} className={cn(classe, "hidden dark:block")} priority={priority} />
      {comTeo ? (
        <span
          className={cn(
            "font-[family-name:var(--font-display)] font-light leading-none tracking-[-0.03em] text-[var(--text-strong)]",
            PALAVRA[size],
          )}
        >
          Teo
        </span>
      ) : null}
    </span>
  );
}
