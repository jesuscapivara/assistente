import Link from "next/link";

/**
 * Logo do KoreOS (limão + nome, SVG copiado da landing do KoreOS) com "Teo" ao lado.
 * O símbolo do limão é a marca da família KoreOS; o Teo ainda não tem logo próprio.
 */
export function Logo({ escuro = false }: { escuro?: boolean }) {
  return (
    <Link className="logo" href="/" aria-label="KoreOS Teo, início">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={escuro ? "/marca/logo-escuro.svg" : "/marca/logo-claro.svg"} alt="" width={124} height={30} />
      <span className="teo" aria-hidden="true">
        Teo
      </span>
    </Link>
  );
}
